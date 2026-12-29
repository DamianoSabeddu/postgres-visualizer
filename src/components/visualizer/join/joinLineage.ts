import type { TableSnapshot } from "../../../services/db";
import type { JoinAnalysis } from "../../../services/ast";
import type {
	ChainLineageEntry,
	MatchPair,
	ResolvedJoinStep,
	ResultRowMapping,
	SpotlightFocus,
	SpotlightSets,
} from "./types";

const MAX_LINEAGE_ROWS = 400;

export const buildFullChainLineage = (
	joinAnalysis: JoinAnalysis | null,
	steps: ResolvedJoinStep[],
	tablesData: Record<string, TableSnapshot>,
): ChainLineageEntry[] => {
	if (!joinAnalysis || steps.length === 0) return [];

	const baseTable = joinAnalysis.baseTable.name;
	const baseRows = tablesData[baseTable]?.rows ?? [];
	let current: ChainLineageEntry[] = baseRows.map((_, idx) => ({
		tableIndices: { [baseTable]: idx },
	}));

	for (const step of steps) {
		const rRows = tablesData[step.rightTable]?.rows ?? [];
		const next: ChainLineageEntry[] = [];
		const matchedRightIndices = new Set<number>();

		if (step.type === "CROSS") {
			for (const entry of current) {
				for (let ri = 0; ri < rRows.length; ri++) {
					if (next.length >= MAX_LINEAGE_ROWS) break;
					next.push({
						tableIndices: {
							...entry.tableIndices,
							[step.rightTable]: ri,
						},
					});
				}
			}
			current = next;
			continue;
		}

		const lCol = step.leftColumn;
		const rCol = step.rightColumn;

		for (const entry of current) {
			const leftIdx = entry.tableIndices[step.leftTable] ?? null;
			const lRow =
				leftIdx !== null ? tablesData[step.leftTable]?.rows[leftIdx] : null;
			const lVal = lRow && lCol ? lRow[lCol] : null;

			let hadMatch = false;
			if (lVal !== null && lVal !== undefined && rCol) {
				const lStr = String(lVal);
				for (let ri = 0; ri < rRows.length; ri++) {
					const rVal = rRows[ri]?.[rCol];
					if (rVal !== null && rVal !== undefined && lStr === String(rVal)) {
						hadMatch = true;
						matchedRightIndices.add(ri);
						if (next.length < MAX_LINEAGE_ROWS) {
							next.push({
								tableIndices: {
									...entry.tableIndices,
									[step.rightTable]: ri,
								},
							});
						}
					}
				}
			}

			if (!hadMatch && (step.type === "LEFT" || step.type === "FULL")) {
				if (next.length < MAX_LINEAGE_ROWS) {
					next.push({
						tableIndices: {
							...entry.tableIndices,
							[step.rightTable]: null,
						},
					});
				}
			}
		}

		if (step.type === "RIGHT" || step.type === "FULL") {
			const existingTables = Object.keys(
				current[0]?.tableIndices ?? { [step.leftTable]: null },
			);
			for (let ri = 0; ri < rRows.length; ri++) {
				if (!matchedRightIndices.has(ri) && next.length < MAX_LINEAGE_ROWS) {
					const nullMap: Record<string, number | null> = {};
					for (const tbl of existingTables) {
						nullMap[tbl] = null;
					}
					nullMap[step.rightTable] = ri;
					next.push({ tableIndices: nullMap });
				}
			}
		}

		current = next;
	}

	return current;
};

const scoreLineageForResultRow = (
	resRow: Record<string, any>,
	lineage: ChainLineageEntry,
	step: ResolvedJoinStep,
	tablesData: Record<string, TableSnapshot>,
): number => {
	const entries = Object.entries(resRow);
	if (entries.length === 0) return -1;

	const valueSet = new Set<string>();
	const colValuePairs = new Map<string, Set<string>>();
	let lineageNullTableCount = 0;
	const activeTableValues = new Map<string, Set<string>>();

	for (const [tbl, rowIdx] of Object.entries(lineage.tableIndices)) {
		if (rowIdx === null) {
			lineageNullTableCount++;
			continue;
		}
		const srcRow = tablesData[tbl]?.rows[rowIdx];
		if (!srcRow) continue;
		const tblVals = new Set<string>();
		for (const [k, v] of Object.entries(srcRow)) {
			if (k === "_ctid" || v === null || v === undefined) continue;
			const str = String(v);
			valueSet.add(str);
			tblVals.add(str);
			const colSet = colValuePairs.get(k) ?? new Set<string>();
			colSet.add(str);
			colValuePairs.set(k, colSet);
		}
		activeTableValues.set(tbl, tblVals);
	}

	let score = 0;
	let matchedNonNull = 0;
	let totalNonNull = 0;
	let resultNullCount = 0;

	for (const [key, val] of entries) {
		if (val === null || val === undefined) {
			resultNullCount++;
			continue;
		}
		totalNonNull++;
		const str = String(val);

		const exactColMatch = colValuePairs.get(key)?.has(str) ?? false;
		if (exactColMatch) {
			matchedNonNull++;
			score += 12;
		} else if (valueSet.has(str)) {
			matchedNonNull++;
			score += 8;
		} else {
			score -= 20;
		}
	}

	if (totalNonNull > 0 && matchedNonNull < totalNonNull) {
		return -1;
	}

	const leftIdx = lineage.tableIndices[step.leftTable] ?? null;
	const rightIdx = lineage.tableIndices[step.rightTable] ?? null;

	const leftVals = activeTableValues.get(step.leftTable);
	const rightVals = activeTableValues.get(step.rightTable);
	let touchesLeft = false;
	let touchesRight = false;
	for (const [, val] of entries) {
		if (val === null || val === undefined) continue;
		const str = String(val);
		if (leftVals?.has(str)) touchesLeft = true;
		if (rightVals?.has(str)) touchesRight = true;
	}

	if (touchesLeft && touchesRight && leftIdx !== null && rightIdx !== null) {
		score += 10;
	}

	if (resultNullCount > 0 && lineageNullTableCount > 0) {
		score += 15;
	} else if (resultNullCount === 0 && lineageNullTableCount > 0) {
		score -= 10;
	} else if (resultNullCount > 0 && lineageNullTableCount === 0) {
		score -= 3;
	}

	return score;
};

export const computeResultRowMappings = (
	step: ResolvedJoinStep | null,
	lineageList: ChainLineageEntry[],
	queryResult: Record<string, any>[],
	tablesData: Record<string, TableSnapshot>,
): ResultRowMapping[] => {
	if (!step || lineageList.length === 0 || queryResult.length === 0) {
		return [];
	}

	const usedLineage = new Set<number>();

	return queryResult.map((resRow) => {
		let bestIdx = -1;
		let bestScore = -1;

		for (let i = 0; i < lineageList.length; i++) {
			const s = scoreLineageForResultRow(
				resRow,
				lineageList[i]!,
				step,
				tablesData,
			);
			if (s < 0) continue;
			const effectiveScore = usedLineage.has(i) ? s - 0.5 : s;
			if (effectiveScore > bestScore) {
				bestScore = effectiveScore;
				bestIdx = i;
			}
		}

		if (bestIdx === -1) {
			return { leftIndex: null, rightIndex: null, edgeId: null };
		}

		usedLineage.add(bestIdx);
		const chosen = lineageList[bestIdx]!;
		const leftIndex = chosen.tableIndices[step.leftTable] ?? null;
		const rightIndex = chosen.tableIndices[step.rightTable] ?? null;

		let edgeId: string | null = null;
		if (leftIndex !== null && rightIndex !== null) {
			const prefix = step.type === "CROSS" ? "c" : "m";
			edgeId = `${prefix}-${leftIndex}-${rightIndex}`;
		}

		return { leftIndex, rightIndex, edgeId };
	});
};

export const computeSpotlightSets = (
	focus: SpotlightFocus | null,
	pairs: MatchPair[],
	mappings: ResultRowMapping[],
): SpotlightSets => {
	const leftIndices = new Set<number>();
	const rightIndices = new Set<number>();
	const edgeIds = new Set<string>();
	const resultIndices = new Set<number>();

	if (!focus) {
		return {
			active: false,
			leftIndices,
			rightIndices,
			edgeIds,
			resultIndices,
		};
	}

	if (focus.kind === "left") {
		leftIndices.add(focus.index);
		for (const p of pairs) {
			if (p.leftIndex === focus.index) {
				rightIndices.add(p.rightIndex);
				edgeIds.add(p.id);
			}
		}
		mappings.forEach((m, rIdx) => {
			if (m.leftIndex === focus.index) resultIndices.add(rIdx);
		});
	} else if (focus.kind === "right") {
		rightIndices.add(focus.index);
		for (const p of pairs) {
			if (p.rightIndex === focus.index) {
				leftIndices.add(p.leftIndex);
				edgeIds.add(p.id);
			}
		}
		mappings.forEach((m, rIdx) => {
			if (m.rightIndex === focus.index) resultIndices.add(rIdx);
		});
	} else if (focus.kind === "edge") {
		const pair = pairs.find((p) => p.id === focus.edgeId);
		if (pair) {
			leftIndices.add(pair.leftIndex);
			rightIndices.add(pair.rightIndex);
			edgeIds.add(pair.id);
			mappings.forEach((m, rIdx) => {
				if (
					m.leftIndex === pair.leftIndex &&
					m.rightIndex === pair.rightIndex
				) {
					resultIndices.add(rIdx);
				}
			});
		}
	} else if (focus.kind === "result") {
		resultIndices.add(focus.index);
		const mapping = mappings[focus.index];
		if (mapping) {
			if (mapping.leftIndex !== null) leftIndices.add(mapping.leftIndex);
			if (mapping.rightIndex !== null) rightIndices.add(mapping.rightIndex);
			if (mapping.edgeId) edgeIds.add(mapping.edgeId);
		}
	}

	return {
		active: true,
		leftIndices,
		rightIndices,
		edgeIds,
		resultIndices,
	};
};
