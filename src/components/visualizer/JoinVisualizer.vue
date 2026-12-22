<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
	Table,
	Key,
	Link2,
	GitMerge,
	Sparkles,
	X,
	MousePointerClick,
	ArrowRight,
	ArrowLeft,
	Layers,
} from "lucide-vue-next";
import type { ForeignKeyRelation, TableSnapshot } from "../../services/db";
import type { JoinAnalysis, JoinClauseInfo, JoinType } from "../../services/ast";
import type { DbErrorInfo } from "../../store/useDbStore";

const props = withDefaults(
	defineProps<{
		tablesData: Record<string, TableSnapshot>;
		foreignKeys: ForeignKeyRelation[];
		joinAnalysis?: JoinAnalysis | null;
		queryResult: Record<string, any>[];
		lastError?: DbErrorInfo | null;
		lastSql?: string;
	}>(),
	{
		joinAnalysis: null,
		lastError: null,
		lastSql: "",
	},
);

// --- STATO INTERATTIVO (STEP SWITCHER & SPOTLIGHT CROSS-HIGHLIGHT) ---
type SpotlightFocus =
	| { kind: "left"; index: number }
	| { kind: "right"; index: number }
	| { kind: "result"; index: number }
	| { kind: "edge"; edgeId: string };

const activeJoinStep = ref(0);
const hoveredFocus = ref<SpotlightFocus | null>(null);
const pinnedFocus = ref<SpotlightFocus | null>(null);

const activeFocus = computed<SpotlightFocus | null>(
	() => pinnedFocus.value ?? hoveredFocus.value,
);

const clearFocus = () => {
	pinnedFocus.value = null;
	hoveredFocus.value = null;
};

const togglePinFocus = (focus: SpotlightFocus) => {
	const current = pinnedFocus.value;
	if (current && current.kind === focus.kind) {
		if (
			(current.kind === "edge" &&
				focus.kind === "edge" &&
				current.edgeId === focus.edgeId) ||
			(current.kind !== "edge" &&
				focus.kind !== "edge" &&
				current.index === focus.index)
		) {
			pinnedFocus.value = null;
			return;
		}
	}
	pinnedFocus.value = focus;
};

watch(
	() => [props.joinAnalysis, props.queryResult, props.lastSql],
	() => {
		activeJoinStep.value = 0;
		pinnedFocus.value = null;
		hoveredFocus.value = null;
	},
	{ deep: true },
);

watch(activeJoinStep, () => {
	pinnedFocus.value = null;
	hoveredFocus.value = null;
});

// --- MAPPA ALIAS E COSTRUZIONE STEP DI JOIN (SUPPORTA CATENE 3+ TABELLE) ---
interface ResolvedJoinStep {
	stepIndex: number;
	type: JoinType;
	leftTable: string;
	leftAlias?: string;
	rightTable: string;
	rightAlias?: string;
	leftColumn: string | null;
	rightColumn: string | null;
	onDisplay: string | null;
}

const aliasToTableMap = computed<Map<string, string>>(() => {
	const map = new Map<string, string>();
	const ja = props.joinAnalysis;
	if (!ja) return map;

	map.set(ja.baseTable.name.toLowerCase(), ja.baseTable.name);
	if (ja.baseTable.alias) {
		map.set(ja.baseTable.alias.toLowerCase(), ja.baseTable.name);
	}
	for (const j of ja.joins) {
		map.set(j.table.toLowerCase(), j.table);
		if (j.alias) {
			map.set(j.alias.toLowerCase(), j.table);
		}
	}
	return map;
});

const tableToAliasMap = computed<Map<string, string>>(() => {
	const map = new Map<string, string>();
	const ja = props.joinAnalysis;
	if (!ja) return map;

	if (ja.baseTable.alias) {
		map.set(ja.baseTable.name, ja.baseTable.alias);
	}
	for (const j of ja.joins) {
		if (j.alias) {
			map.set(j.table, j.alias);
		}
	}
	return map;
});

const getTableFields = (tableName: string): string[] => {
	const snap = props.tablesData[tableName];
	if (snap && snap.fields.length > 0) return snap.fields;
	const firstRow = snap?.rows[0];
	if (firstRow) {
		return Object.keys(firstRow).filter((k) => k !== "_ctid");
	}
	return [];
};

const resolveTableQualifier = (qualifier?: string): string | null => {
	if (!qualifier) return null;
	const resolved = aliasToTableMap.value.get(qualifier.toLowerCase());
	if (resolved) return resolved;
	const direct = Object.keys(props.tablesData).find(
		(t) => t.toLowerCase() === qualifier.toLowerCase(),
	);
	return direct ?? null;
};

const resolveJoinColumnsForStep = (
	join: JoinClauseInfo,
	leftTable: string,
	rightTable: string,
): { leftColumn: string | null; rightColumn: string | null } => {
	const on = join.onCondition;
	if (!on || join.type === "CROSS") {
		return { leftColumn: null, rightColumn: null };
	}

	const leftFields = getTableFields(leftTable);
	const rightFields = getTableFields(rightTable);
	const qualA = resolveTableQualifier(on.leftTable);
	const qualB = resolveTableQualifier(on.rightTable);

	// 1. Entrambi i qualificatori (o alias) risolti
	if (qualA && qualB) {
		if (qualA === leftTable && qualB === rightTable) {
			return { leftColumn: on.leftColumn, rightColumn: on.rightColumn };
		}
		if (qualA === rightTable && qualB === leftTable) {
			return { leftColumn: on.rightColumn, rightColumn: on.leftColumn };
		}
	}

	// 2. Un solo qualificatore presente
	if (qualA && !qualB) {
		if (qualA === leftTable) {
			return { leftColumn: on.leftColumn, rightColumn: on.rightColumn };
		}
		if (qualA === rightTable) {
			return { leftColumn: on.rightColumn, rightColumn: on.leftColumn };
		}
	}
	if (!qualA && qualB) {
		if (qualB === rightTable) {
			return { leftColumn: on.leftColumn, rightColumn: on.rightColumn };
		}
		if (qualB === leftTable) {
			return { leftColumn: on.rightColumn, rightColumn: on.leftColumn };
		}
	}

	// 3. Fallback su presenza colonna nello schema delle due tabelle (es. prefissi omessi)
	const aInLeft = leftFields.includes(on.leftColumn);
	const bInRight = rightFields.includes(on.rightColumn);
	const bInLeft = leftFields.includes(on.rightColumn);
	const aInRight = rightFields.includes(on.leftColumn);

	if (aInLeft && bInRight && !(bInLeft && aInRight)) {
		return { leftColumn: on.leftColumn, rightColumn: on.rightColumn };
	}
	if (bInLeft && aInRight && !(aInLeft && bInRight)) {
		return { leftColumn: on.rightColumn, rightColumn: on.leftColumn };
	}
	if (aInLeft && bInRight) {
		return { leftColumn: on.leftColumn, rightColumn: on.rightColumn };
	}
	if (bInLeft && aInRight) {
		return { leftColumn: on.rightColumn, rightColumn: on.leftColumn };
	}

	return {
		leftColumn: on.leftColumn || null,
		rightColumn: on.rightColumn || null,
	};
};

const joinSteps = computed<ResolvedJoinStep[]>(() => {
	const ja = props.joinAnalysis;
	if (!ja || ja.joins.length === 0) return [];

	const seenTables: string[] = [ja.baseTable.name];
	const steps: ResolvedJoinStep[] = [];

	for (let i = 0; i < ja.joins.length; i++) {
		const join = ja.joins[i]!;
		const rightTable = join.table;

		let leftTable = seenTables[seenTables.length - 1] ?? ja.baseTable.name;

		if (i === 0) {
			leftTable = ja.baseTable.name;
		} else {
			// Determina quale delle tabelle precedenti partecipa alla condizione ON di questo step
			const on = join.onCondition;
			const qualA = resolveTableQualifier(on?.leftTable);
			const qualB = resolveTableQualifier(on?.rightTable);

			if (qualA && qualA !== rightTable && seenTables.includes(qualA)) {
				leftTable = qualA;
			} else if (
				qualB &&
				qualB !== rightTable &&
				seenTables.includes(qualB)
			) {
				leftTable = qualB;
			} else if (on) {
				// Fallback tramite colonne presenti nello schema delle tabelle precedenti
				const candidate = [...seenTables].reverse().find((tbl) => {
					const fields = getTableFields(tbl);
					return (
						(on.leftColumn && fields.includes(on.leftColumn)) ||
						(on.rightColumn && fields.includes(on.rightColumn))
					);
				});
				if (candidate) leftTable = candidate;
			} else {
				// Fallback tramite FK conosciute
				const fkMatch = props.foreignKeys.find(
					(fk) =>
						(fk.sourceTable === rightTable &&
							seenTables.includes(fk.targetTable)) ||
						(fk.targetTable === rightTable &&
							seenTables.includes(fk.sourceTable)),
				);
				if (fkMatch) {
					leftTable =
						fkMatch.sourceTable === rightTable
							? fkMatch.targetTable
							: fkMatch.sourceTable;
				}
			}
		}

		const { leftColumn, rightColumn } = resolveJoinColumnsForStep(
			join,
			leftTable,
			rightTable,
		);

		const leftAlias = tableToAliasMap.value.get(leftTable);
		const rightAlias = join.alias ?? tableToAliasMap.value.get(rightTable);

		let onDisplay: string | null = null;
		if (join.type !== "CROSS") {
			if (join.onCondition?.raw) {
				onDisplay = join.onCondition.raw.startsWith("USING")
					? join.onCondition.raw
					: `ON ${join.onCondition.raw}`;
			} else if (leftColumn && rightColumn) {
				onDisplay = `ON ${leftAlias ?? leftTable}.${leftColumn} = ${rightAlias ?? rightTable}.${rightColumn}`;
			}
		}

		steps.push({
			stepIndex: i,
			type: join.type,
			leftTable,
			leftAlias,
			rightTable,
			rightAlias,
			leftColumn,
			rightColumn,
			onDisplay,
		});

		if (!seenTables.includes(rightTable)) {
			seenTables.push(rightTable);
		}
	}

	return steps;
});

const safeStepIndex = computed(() => {
	if (joinSteps.value.length === 0) return 0;
	return Math.min(Math.max(activeJoinStep.value, 0), joinSteps.value.length - 1);
});

const currentStep = computed<ResolvedJoinStep | null>(
	() => joinSteps.value[safeStepIndex.value] ?? null,
);

// --- SIMULAZIONE MATCHING PER LO STEP ATTIVO ---
type RowMatchStatus = "matched" | "cross" | "preserved-null" | "excluded";

interface MatchPair {
	id: string;
	leftIndex: number;
	rightIndex: number;
	kind: "matched" | "cross";
	joinValue?: string;
}

const leftRows = computed<Record<string, any>[]>(() => {
	const step = currentStep.value;
	if (!step) return [];
	return props.tablesData[step.leftTable]?.rows ?? [];
});

const rightRows = computed<Record<string, any>[]>(() => {
	const step = currentStep.value;
	if (!step) return [];
	return props.tablesData[step.rightTable]?.rows ?? [];
});

const leftFields = computed<string[]>(() => {
	const step = currentStep.value;
	if (!step) return [];
	return getTableFields(step.leftTable);
});

const rightFields = computed<string[]>(() => {
	const step = currentStep.value;
	if (!step) return [];
	return getTableFields(step.rightTable);
});

const stepMatching = computed(() => {
	const step = currentStep.value;
	const lRows = leftRows.value;
	const rRows = rightRows.value;

	if (!step) {
		return {
			pairs: [] as MatchPair[],
			leftStatuses: [] as RowMatchStatus[],
			rightStatuses: [] as RowMatchStatus[],
			matchedCount: 0,
			nullCount: 0,
			excludedCount: 0,
		};
	}

	const pairs: MatchPair[] = [];
	const matchedLeft = new Set<number>();
	const matchedRight = new Set<number>();

	if (step.type === "CROSS") {
		for (let li = 0; li < lRows.length; li++) {
			for (let ri = 0; ri < rRows.length; ri++) {
				pairs.push({
					id: `c-${li}-${ri}`,
					leftIndex: li,
					rightIndex: ri,
					kind: "cross",
				});
				matchedLeft.add(li);
				matchedRight.add(ri);
			}
		}

		return {
			pairs,
			leftStatuses: lRows.map((): RowMatchStatus => "cross"),
			rightStatuses: rRows.map((): RowMatchStatus => "cross"),
			matchedCount: pairs.length,
			nullCount: 0,
			excludedCount: 0,
		};
	}

	const lCol = step.leftColumn;
	const rCol = step.rightColumn;

	if (lCol && rCol) {
		for (let li = 0; li < lRows.length; li++) {
			const lVal = lRows[li]?.[lCol];
			if (lVal === null || lVal === undefined) continue;
			const lStr = String(lVal);
			for (let ri = 0; ri < rRows.length; ri++) {
				const rVal = rRows[ri]?.[rCol];
				if (rVal === null || rVal === undefined) continue;
				if (lStr === String(rVal)) {
					pairs.push({
						id: `m-${li}-${ri}`,
						leftIndex: li,
						rightIndex: ri,
						kind: "matched",
						joinValue: lStr,
					});
					matchedLeft.add(li);
					matchedRight.add(ri);
				}
			}
		}
	}

	const preserveLeft = step.type === "LEFT" || step.type === "FULL";
	const preserveRight = step.type === "RIGHT" || step.type === "FULL";

	const leftStatuses: RowMatchStatus[] = lRows.map((_, li) => {
		if (matchedLeft.has(li)) return "matched";
		return preserveLeft ? "preserved-null" : "excluded";
	});

	const rightStatuses: RowMatchStatus[] = rRows.map((_, ri) => {
		if (matchedRight.has(ri)) return "matched";
		return preserveRight ? "preserved-null" : "excluded";
	});

	const nullCount =
		leftStatuses.filter((s) => s === "preserved-null").length +
		rightStatuses.filter((s) => s === "preserved-null").length;

	const excludedCount =
		leftStatuses.filter((s) => s === "excluded").length +
		rightStatuses.filter((s) => s === "excluded").length;

	return {
		pairs,
		leftStatuses,
		rightStatuses,
		matchedCount: pairs.length,
		nullCount,
		excludedCount,
	};
});

// --- LINEAGE COMPLETO DELLA CATENA JOIN PER CROSS-HIGHLIGHT COL RISULTATO PGLITE ---
interface ChainLineageEntry {
	tableIndices: Record<string, number | null>;
}

const fullChainLineage = computed<ChainLineageEntry[]>(() => {
	const ja = props.joinAnalysis;
	const steps = joinSteps.value;
	if (!ja || steps.length === 0) return [];

	const baseTable = ja.baseTable.name;
	const baseRows = props.tablesData[baseTable]?.rows ?? [];
	let current: ChainLineageEntry[] = baseRows.map((_, idx) => ({
		tableIndices: { [baseTable]: idx },
	}));

	const MAX_LINEAGE_ROWS = 400;

	for (const step of steps) {
		const rRows = props.tablesData[step.rightTable]?.rows ?? [];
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
				leftIdx !== null
					? props.tablesData[step.leftTable]?.rows[leftIdx]
					: null;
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
});

interface ResultRowMapping {
	leftIndex: number | null;
	rightIndex: number | null;
	edgeId: string | null;
}

const scoreLineageForResultRow = (
	resRow: Record<string, any>,
	lineage: ChainLineageEntry,
	step: ResolvedJoinStep,
): number => {
	const entries = Object.entries(resRow);
	if (entries.length === 0) return -1;

	// Raccogli coppie (colonna -> valore) e set valori dalle righe sorgenti del lineage
	const valueSet = new Set<string>();
	const colValuePairs = new Map<string, Set<string>>();
	let lineageNullTableCount = 0;
	const activeTableValues = new Map<string, Set<string>>();

	for (const [tbl, rowIdx] of Object.entries(lineage.tableIndices)) {
		if (rowIdx === null) {
			lineageNullTableCount++;
			continue;
		}
		const srcRow = props.tablesData[tbl]?.rows[rowIdx];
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
			// Valore presente nel risultato che non appartiene a questo lineage: penalizza forte
			score -= 20;
		}
	}

	if (totalNonNull > 0 && matchedNonNull < totalNonNull) {
		return -1;
	}

	// Bonus se copre valori sia del lato sinistro che del lato destro dello step corrente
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

	// Coerenza NULL: se la riga risultato ha NULL e il lineage ha un lato NULL, premia; altrimenti penalizza discrepanza
	if (resultNullCount > 0 && lineageNullTableCount > 0) {
		score += 15;
	} else if (resultNullCount === 0 && lineageNullTableCount > 0) {
		score -= 10;
	} else if (resultNullCount > 0 && lineageNullTableCount === 0) {
		// Potrebbe essere una colonna nullable reale (es. dipartimento_id = NULL) ma penalizza leggermente rispetto a un lineage con lato NULL
		score -= 3;
	}

	return score;
};

const resultRowMappings = computed<ResultRowMapping[]>(() => {
	const step = currentStep.value;
	const lineageList = fullChainLineage.value;
	if (!step || lineageList.length === 0 || props.queryResult.length === 0) {
		return [];
	}

	const usedLineage = new Set<number>();

	return props.queryResult.map((resRow) => {
		let bestIdx = -1;
		let bestScore = -1;

		for (let i = 0; i < lineageList.length; i++) {
			const s = scoreLineageForResultRow(resRow, lineageList[i]!, step);
			if (s < 0) continue;
			// Preferisci un lineage non ancora consumato a parità di punteggio (es. righe con colonne parziali)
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
});

// --- RISOLUZIONE INSIEMI SPOTLIGHT (RIGHE SX, RIGHE DX, ARCHI, RIGHE RISULTATO) ---
const spotlightSets = computed(() => {
	const focus = activeFocus.value;
	const pairs = stepMatching.value.pairs;
	const mappings = resultRowMappings.value;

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
});

// --- CALCOLO GEOMETRIA SVG ARCHI BEZIER + STUB NULL ---
interface ComputedJoinEdge {
	pair: MatchPair;
	d: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
	highlighted: boolean;
	dimmed: boolean;
	isCrossIdle: boolean;
	showParticle: boolean;
}

interface ComputedNullStub {
	key: string;
	side: "left" | "right";
	rowIndex: number;
	d: string;
	portX: number;
	portY: number;
	pillX: number;
	pillY: number;
	highlighted: boolean;
	dimmed: boolean;
}

const stageContainerRef = ref<HTMLElement | null>(null);
const computedEdges = ref<ComputedJoinEdge[]>([]);
const computedNullStubs = ref<ComputedNullStub[]>([]);
const prefersReducedMotion = ref(false);
let resizeObserver: ResizeObserver | null = null;
let rafId: number | null = null;
let reducedMotionQuery: MediaQueryList | null = null;

const updateReducedMotion = () => {
	prefersReducedMotion.value = Boolean(reducedMotionQuery?.matches);
};

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
	reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	updateReducedMotion();
	reducedMotionQuery.addEventListener?.("change", updateReducedMotion);
}

const computeSvgGeometry = () => {
	const container = stageContainerRef.value;
	const step = currentStep.value;
	if (!container || !step) {
		computedEdges.value = [];
		computedNullStubs.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedEdges.value = [];
		computedNullStubs.value = [];
		return;
	}

	const leftCard = container.querySelector<HTMLElement>('[data-jv-card="left"]');
	const rightCard = container.querySelector<HTMLElement>('[data-jv-card="right"]');
	if (!leftCard || !rightCard) {
		computedEdges.value = [];
		computedNullStubs.value = [];
		return;
	}

	const lCardRect = leftCard.getBoundingClientRect();
	const rCardRect = rightCard.getBoundingClientRect();

	// Su mobile le card sono impilate verticalmente: non disegnare archi orizzontali
	if (rCardRect.left <= lCardRect.right + 20) {
		computedEdges.value = [];
		computedNullStubs.value = [];
		return;
	}

	const portXLeft = lCardRect.right - cRect.left;
	const portXRight = rCardRect.left - cRect.left;
	const corridorMidX = (portXLeft + portXRight) / 2;

	const pairs = stepMatching.value.pairs;
	const spotlight = spotlightSets.value;

	// Conteggi per distribuire leggermente gli archi che partono/arrivano dalla stessa riga
	const outByLeft = new Map<number, string[]>();
	const inByRight = new Map<number, string[]>();
	for (const p of pairs) {
		const lList = outByLeft.get(p.leftIndex) ?? [];
		lList.push(p.id);
		outByLeft.set(p.leftIndex, lList);

		const rList = inByRight.get(p.rightIndex) ?? [];
		rList.push(p.id);
		inByRight.set(p.rightIndex, rList);
	}

	const nextEdges: ComputedJoinEdge[] = [];

	for (const pair of pairs) {
		const lRowEl = container.querySelector<HTMLElement>(
			`[data-jv-row="left:${pair.leftIndex}"]`,
		);
		const rRowEl = container.querySelector<HTMLElement>(
			`[data-jv-row="right:${pair.rightIndex}"]`,
		);
		if (!lRowEl || !rRowEl) continue;

		const lRect = lRowEl.getBoundingClientRect();
		const rRect = rRowEl.getBoundingClientRect();

		const baseY1 = lRect.top + lRect.height / 2 - cRect.top;
		const baseY2 = rRect.top + rRect.height / 2 - cRect.top;

		const lList = outByLeft.get(pair.leftIndex) ?? [pair.id];
		const lPos = Math.max(lList.indexOf(pair.id), 0);
		const lSpread =
			lList.length > 1
				? (lPos - (lList.length - 1) / 2) * Math.min(4, 10 / lList.length)
				: 0;

		const rList = inByRight.get(pair.rightIndex) ?? [pair.id];
		const rPos = Math.max(rList.indexOf(pair.id), 0);
		const rSpread =
			rList.length > 1
				? (rPos - (rList.length - 1) / 2) * Math.min(4, 10 / rList.length)
				: 0;

		const y1 = baseY1 + lSpread;
		const y2 = baseY2 + rSpread;

		// Ferma la curva 6px prima di entrambi i port dot così punta e pallino non si toccano mai
		const pathX1 = portXLeft + 6;
		const pathX2 = portXRight - 6;
		const dx = Math.max((pathX2 - pathX1) * 0.46, 26);

		const d = `M ${pathX1} ${y1} C ${pathX1 + dx} ${y1}, ${pathX2 - dx} ${y2}, ${pathX2} ${y2}`;

		const isCross = pair.kind === "cross";
		const isInSpotlight = spotlight.edgeIds.has(pair.id);
		const isCrossIdle = isCross && !spotlight.active;
		const highlighted = spotlight.active && isInSpotlight;
		const dimmed = spotlight.active && !isInSpotlight;
		const showParticle =
			!prefersReducedMotion.value &&
			!dimmed &&
			!isCrossIdle &&
			(highlighted || !isCross);

		nextEdges.push({
			pair,
			d,
			portX1: portXLeft,
			portY1: baseY1,
			portX2: portXRight,
			portY2: baseY2,
			highlighted,
			dimmed,
			isCrossIdle,
			showParticle,
		});
	}

	// Stub per righe preservate con NULL (LEFT / RIGHT / FULL)
	const nextStubs: ComputedNullStub[] = [];

	stepMatching.value.leftStatuses.forEach((status, lIdx) => {
		if (status !== "preserved-null") return;
		const lRowEl = container.querySelector<HTMLElement>(
			`[data-jv-row="left:${lIdx}"]`,
		);
		if (!lRowEl) return;
		const lRect = lRowEl.getBoundingClientRect();
		const y = lRect.top + lRect.height / 2 - cRect.top;
		const startX = portXLeft + 6;
		const endX = Math.max(startX + 12, corridorMidX - 28);
		const highlighted =
			spotlight.active && spotlight.leftIndices.has(lIdx);
		const dimmed = spotlight.active && !highlighted;

		nextStubs.push({
			key: `null-left-${lIdx}`,
			side: "left",
			rowIndex: lIdx,
			d: `M ${startX} ${y} L ${endX} ${y}`,
			portX: portXLeft,
			portY: y,
			pillX: corridorMidX + 8,
			pillY: y,
			highlighted,
			dimmed,
		});
	});

	stepMatching.value.rightStatuses.forEach((status, rIdx) => {
		if (status !== "preserved-null") return;
		const rRowEl = container.querySelector<HTMLElement>(
			`[data-jv-row="right:${rIdx}"]`,
		);
		if (!rRowEl) return;
		const rRect = rRowEl.getBoundingClientRect();
		const y = rRect.top + rRect.height / 2 - cRect.top;
		const startX = portXRight - 6;
		const endX = Math.min(startX - 12, corridorMidX + 28);
		const highlighted =
			spotlight.active && spotlight.rightIndices.has(rIdx);
		const dimmed = spotlight.active && !highlighted;

		nextStubs.push({
			key: `null-right-${rIdx}`,
			side: "right",
			rowIndex: rIdx,
			d: `M ${startX} ${y} L ${endX} ${y}`,
			portX: portXRight,
			portY: y,
			pillX: corridorMidX - 8,
			pillY: y,
			highlighted,
			dimmed,
		});
	});

	computedEdges.value = nextEdges;
	computedNullStubs.value = nextStubs;
};

const scheduleComputeGeometry = () => {
	nextTick(() => {
		if (rafId !== null) cancelAnimationFrame(rafId);
		rafId = requestAnimationFrame(() => {
			rafId = null;
			computeSvgGeometry();
		});
	});
};

watch(stageContainerRef, (el) => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		resizeObserver = new ResizeObserver(() => {
			scheduleComputeGeometry();
		});
		resizeObserver.observe(el);
		scheduleComputeGeometry();
	}
});

watch(
	() => [
		props.tablesData,
		props.joinAnalysis,
		props.queryResult,
		safeStepIndex.value,
		activeFocus.value,
	],
	() => {
		scheduleComputeGeometry();
	},
	{ deep: true, immediate: true },
);

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	reducedMotionQuery?.removeEventListener?.("change", updateReducedMotion);
	if (rafId !== null) {
		cancelAnimationFrame(rafId);
		rafId = null;
	}
});

// --- HELPER STILI E METADATI UI ---
const getJoinTypeMeta = (type: JoinType) => {
	switch (type) {
		case "CROSS":
			return {
				label: "CROSS JOIN",
				subtitle: "Prodotto Cartesiano (N × M)",
				badgeClass:
					"bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700/70",
			};
		case "LEFT":
			return {
				label: "LEFT JOIN",
				subtitle: "Tutte le righe sinistre + match destri (NULL se assente)",
				badgeClass:
					"bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700/70",
			};
		case "RIGHT":
			return {
				label: "RIGHT JOIN",
				subtitle: "Tutte le righe destre + match sinistri (NULL se assente)",
				badgeClass:
					"bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700/70",
			};
		case "FULL":
			return {
				label: "FULL JOIN",
				subtitle: "Tutte le righe di entrambi i lati (NULL dove manca match)",
				badgeClass:
					"bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700/70",
			};
		case "INNER":
		default:
			return {
				label: "INNER JOIN",
				subtitle: "Solo le coppie che soddisfano la condizione ON",
				badgeClass:
					"bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/70",
			};
	}
};

const isColForeignKey = (tableName: string, colName: string): boolean => {
	return props.foreignKeys.some(
		(fk) => fk.sourceTable === tableName && fk.sourceColumns.includes(colName),
	);
};

const isColPrimaryKey = (tableName: string, colName: string): boolean => {
	if (colName === "id") return true;
	return props.foreignKeys.some(
		(fk) => fk.targetTable === tableName && fk.targetColumns.includes(colName),
	);
};

const getSourceRowClass = (
	side: "left" | "right",
	rowIndex: number,
	status: RowMatchStatus,
): string => {
	const spotlight = spotlightSets.value;
	const isSelected =
		side === "left"
			? spotlight.leftIndices.has(rowIndex)
			: spotlight.rightIndices.has(rowIndex);

	if (spotlight.active) {
		if (isSelected) {
			if (status === "preserved-null") {
				return "bg-sky-100/95 dark:bg-sky-900/55 text-sky-950 dark:text-sky-100 ring-1 ring-inset ring-sky-400 dark:ring-sky-500 font-semibold";
			}
			if (currentStep.value?.type === "CROSS") {
				return "bg-purple-100/90 dark:bg-purple-900/50 text-purple-950 dark:text-purple-100 ring-1 ring-inset ring-purple-400 dark:ring-purple-500 font-semibold";
			}
			return "bg-emerald-100/90 dark:bg-emerald-900/50 text-emerald-950 dark:text-emerald-100 ring-1 ring-inset ring-emerald-400 dark:ring-emerald-500 font-semibold";
		}
		return "opacity-35 text-gray-500 dark:text-gray-500";
	}

	if (status === "preserved-null") {
		return "bg-sky-50/90 dark:bg-sky-950/40 text-sky-900 dark:text-sky-100 hover:bg-sky-100/80 dark:hover:bg-sky-900/50";
	}
	if (status === "excluded") {
		return "opacity-45 bg-gray-50/70 dark:bg-gray-900/50 text-gray-500 dark:text-gray-500";
	}
	if (status === "cross") {
		return "text-gray-800 dark:text-gray-200 hover:bg-purple-50/70 dark:hover:bg-purple-950/30";
	}
	return "bg-emerald-50/45 dark:bg-emerald-950/20 text-gray-900 dark:text-gray-100 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/45";
};

const resultColumns = computed<string[]>(() => {
	const first = props.queryResult[0];
	if (!first) return [];
	return Object.keys(first);
});

const getResultRowClass = (rIdx: number): string => {
	const spotlight = spotlightSets.value;
	const isSelected = spotlight.resultIndices.has(rIdx);
	const hasNull = Object.values(props.queryResult[rIdx] ?? {}).some(
		(v) => v === null || v === undefined,
	);

	if (spotlight.active) {
		if (isSelected) {
			return hasNull
				? "bg-sky-100/95 dark:bg-sky-900/55 text-sky-950 dark:text-sky-100 ring-1 ring-inset ring-sky-400 dark:ring-sky-500 font-semibold"
				: currentStep.value?.type === "CROSS"
					? "bg-purple-100/90 dark:bg-purple-900/50 text-purple-950 dark:text-purple-100 ring-1 ring-inset ring-purple-400 dark:ring-purple-500 font-semibold"
					: "bg-emerald-100/90 dark:bg-emerald-900/50 text-emerald-950 dark:text-emerald-100 ring-1 ring-inset ring-emerald-400 dark:ring-emerald-500 font-semibold";
		}
		return "opacity-40 text-gray-500 dark:text-gray-500";
	}

	if (hasNull) {
		return "bg-sky-50/55 dark:bg-sky-950/25 text-gray-800 dark:text-gray-200 hover:bg-sky-100/70 dark:hover:bg-sky-950/45";
	}
	return "text-gray-800 dark:text-gray-200 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30";
};

const availableDatasetTables = computed(() =>
	Object.keys(props.tablesData).sort(),
);

const formatCell = (val: unknown): string => {
	if (val === null || val === undefined) return "NULL";
	return String(val);
};

const uniqueLeftPorts = computed(() => {
	const map = new Map<
		number,
		{ x: number; y: number; highlighted: boolean; dimmed: boolean; isCross: boolean }
	>();
	for (const e of computedEdges.value) {
		const existing = map.get(e.pair.leftIndex);
		if (!existing || (e.highlighted && !existing.highlighted) || (!e.dimmed && existing.dimmed)) {
			map.set(e.pair.leftIndex, {
				x: e.portX1,
				y: e.portY1,
				highlighted: e.highlighted,
				dimmed: e.dimmed || e.isCrossIdle,
				isCross: e.pair.kind === "cross",
			});
		}
	}
	return Array.from(map.entries());
});

const uniqueRightPorts = computed(() => {
	const map = new Map<
		number,
		{ x: number; y: number; highlighted: boolean; dimmed: boolean; isCross: boolean }
	>();
	for (const e of computedEdges.value) {
		const existing = map.get(e.pair.rightIndex);
		if (!existing || (e.highlighted && !existing.highlighted) || (!e.dimmed && existing.dimmed)) {
			map.set(e.pair.rightIndex, {
				x: e.portX2,
				y: e.portY2,
				highlighted: e.highlighted,
				dimmed: e.dimmed || e.isCrossIdle,
				isCross: e.pair.kind === "cross",
			});
		}
	}
	return Array.from(map.entries());
});
</script>

<template>
	<div
		class="flex-1 flex flex-col overflow-y-auto p-4 sm:p-5 gap-4 bg-gray-50 dark:bg-gray-950 transition-colors duration-300"
	>
		<!-- SLOT HINT / ERRORI SQL -->
		<div v-if="lastError" class="shrink-0">
			<slot name="hint" />
		</div>

		<!-- MODALITÀ ATTIVA: QUERY CON JOIN -->
		<template v-if="currentStep">
			<!-- 1. HEADER SEMANTICO DELLA JOIN ATTIVA -->
			<div
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5 shadow-xs space-y-3"
			>
				<div class="flex items-center justify-between gap-2 flex-wrap">
					<div class="flex items-center gap-2 flex-wrap min-w-0">
						<span
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold border"
							:class="getJoinTypeMeta(currentStep.type).badgeClass"
						>
							<GitMerge :size="13" />
							<span>{{ getJoinTypeMeta(currentStep.type).label }}</span>
						</span>

						<span
							v-if="currentStep.type === 'CROSS'"
							class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70"
						>
							Prodotto Cartesiano ({{ leftRows.length }} × {{ rightRows.length }} = {{ stepMatching.matchedCount }})
						</span>
						<span
							v-else-if="currentStep.onDisplay"
							class="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 break-all"
						>
							{{ currentStep.onDisplay }}
						</span>
					</div>

					<button
						v-if="pinnedFocus"
						@click="clearFocus"
						class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
					>
						<X :size="12" />
						<span>Rimuovi selezione</span>
					</button>
				</div>

				<!-- Contatori live + spiegazione sintetica -->
				<div class="flex items-center justify-between gap-3 flex-wrap">
					<p class="text-xs text-gray-500 dark:text-gray-400">
						{{ getJoinTypeMeta(currentStep.type).subtitle }}
					</p>

					<div class="flex items-center gap-2 flex-wrap">
						<span
							class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
						>
							<span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
							<span>Righe abbinate: {{ stepMatching.matchedCount }}</span>
						</span>
						<span
							class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
						>
							<span class="w-1.5 h-1.5 rounded-full bg-sky-500" />
							<span>Righe con NULL: {{ stepMatching.nullCount }}</span>
						</span>
						<span
							class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700"
						>
							<span class="w-1.5 h-1.5 rounded-full bg-gray-400" />
							<span>Righe escluse: {{ stepMatching.excludedCount }}</span>
						</span>
					</div>
				</div>

				<!-- Switcher per JOIN a catena (3+ tabelle) -->
				<div
					v-if="joinSteps.length > 1"
					class="pt-2.5 border-t border-gray-100 dark:border-gray-800 flex items-center gap-2 flex-wrap"
				>
					<span
						class="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
					>
						<Layers :size="12" />
						<span>Catena JOIN:</span>
					</span>
					<button
						v-for="step in joinSteps"
						:key="step.stepIndex"
						@click="activeJoinStep = step.stepIndex"
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer"
						:class="
							step.stepIndex === safeStepIndex
								? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
								: 'bg-gray-50 dark:bg-gray-800/80 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-400 dark:hover:border-emerald-700'
						"
					>
						<span>Passo {{ step.stepIndex + 1 }}:</span>
						<span>{{ step.leftTable }} ⋈ {{ step.rightTable }}</span>
						<span
							class="px-1 py-0.2 rounded text-[9px] font-bold"
							:class="
								step.stepIndex === safeStepIndex
									? 'bg-white/20 text-white'
									: 'bg-gray-200/80 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
							"
						>
							{{ step.type }}
						</span>
					</button>
				</div>
			</div>

			<!-- 2. AREA DI MATCHING RIGA-PER-RIGA CON ARCHI SVG -->
			<div
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between gap-2 flex-wrap"
				>
					<span
						class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300"
					>
						<Sparkles :size="13" class="text-emerald-500" />
						<span>Matching Riga-per-Riga</span>
					</span>
					<span
						class="inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500"
					>
						<MousePointerClick :size="12" />
						<span v-if="currentStep.type === 'CROSS'">
							Passa il mouse o clicca una riga sinistra per accendere i suoi archi
						</span>
						<span v-else>
							Passa il mouse o clicca una riga per evidenziare il collegamento
						</span>
					</span>
				</div>

				<div
					class="p-4 overflow-x-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
				>
					<div ref="stageContainerRef" class="relative min-w-full">
						<div
							class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_132px_minmax(0,1fr)] items-start gap-y-4"
						>
							<!-- TABELLA SINISTRA -->
							<div
								data-jv-card="left"
								class="rounded-xl border border-gray-200 dark:border-gray-700/90 bg-white dark:bg-gray-900 shadow-xs overflow-hidden min-w-0"
							>
								<div
									class="px-3 py-2 bg-gray-100/85 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700/80 flex items-center justify-between gap-2"
								>
									<span
										class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100 truncate"
									>
										<Table :size="13" class="text-emerald-500 shrink-0" />
										<span>{{ currentStep.leftTable }}</span>
										<span
											v-if="currentStep.leftAlias"
											class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
										>
											AS {{ currentStep.leftAlias }}
										</span>
									</span>
									<span
										class="shrink-0 text-[10px] font-mono text-gray-400 dark:text-gray-500"
									>
										Sinistra ({{ leftRows.length }})
									</span>
								</div>

								<div class="overflow-x-auto">
									<table
										class="w-full text-left border-collapse font-mono text-[11px]"
									>
										<thead>
											<tr
												class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/50"
											>
												<th
													v-for="col in leftFields"
													:key="col"
													class="px-2.5 py-1.5 text-[10px] font-semibold whitespace-nowrap"
													:class="
														col === currentStep.leftColumn
															? 'bg-emerald-100/75 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
															: 'text-gray-500 dark:text-gray-400'
													"
												>
													<span class="inline-flex items-center gap-1">
														<Key
															v-if="isColPrimaryKey(currentStep.leftTable, col)"
															:size="9"
															class="text-amber-500 shrink-0"
														/>
														<Link2
															v-else-if="isColForeignKey(currentStep.leftTable, col)"
															:size="9"
															class="text-purple-500 shrink-0"
														/>
														<span>{{ col }}</span>
													</span>
												</th>
												<th
													class="px-2 py-1.5 text-[10px] font-semibold text-right text-gray-400 dark:text-gray-500 whitespace-nowrap"
												>
													Stato
												</th>
											</tr>
										</thead>
										<tbody
											class="divide-y divide-gray-100 dark:divide-gray-800/80"
										>
											<tr
												v-for="(row, lIdx) in leftRows"
												:key="row._ctid ?? lIdx"
												:data-jv-row="`left:${lIdx}`"
												@mouseenter="
													hoveredFocus = { kind: 'left', index: lIdx }
												"
												@mouseleave="hoveredFocus = null"
												@click="
													togglePinFocus({ kind: 'left', index: lIdx })
												"
												class="transition-all duration-150 cursor-pointer"
												:class="
													getSourceRowClass(
														'left',
														lIdx,
														stepMatching.leftStatuses[lIdx] ?? 'excluded',
													)
												"
											>
												<td
													v-for="col in leftFields"
													:key="col"
													class="px-2.5 py-1.5 whitespace-nowrap"
													:class="
														col === currentStep.leftColumn
															? 'font-bold'
															: ''
													"
												>
													<span
														:class="
															row[col] === null ||
															row[col] === undefined
																? 'italic text-sky-600 dark:text-sky-400 font-semibold'
																: ''
														"
													>
														{{ formatCell(row[col]) }}
													</span>
												</td>
												<td
													class="px-2 py-1.5 text-right whitespace-nowrap"
												>
													<span
														v-if="
															stepMatching.leftStatuses[lIdx] ===
															'excluded'
														"
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
													>
														Esclusa
													</span>
													<span
														v-else-if="
															stepMatching.leftStatuses[lIdx] ===
															'preserved-null'
														"
														class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-100 dark:bg-sky-900/70 text-sky-700 dark:text-sky-300"
													>
														<ArrowRight :size="9" />
														<span>NULL</span>
													</span>
													<span
														v-else-if="
															stepMatching.leftStatuses[lIdx] ===
															'cross'
														"
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
													>
														× {{ rightRows.length }}
													</span>
													<span
														v-else
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
													>
														Match
													</span>
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>

							<!-- CORRIDOIO CENTRALE DEDICATO (132px su md+) -->
							<div
								class="hidden md:flex flex-col items-center justify-center self-stretch pointer-events-none select-none"
							/>

							<!-- TABELLA DESTRA -->
							<div
								data-jv-card="right"
								class="md:col-start-3 rounded-xl border border-gray-200 dark:border-gray-700/90 bg-white dark:bg-gray-900 shadow-xs overflow-hidden min-w-0"
							>
								<div
									class="px-3 py-2 bg-gray-100/85 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700/80 flex items-center justify-between gap-2"
								>
									<span
										class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100 truncate"
									>
										<Table :size="13" class="text-purple-500 shrink-0" />
										<span>{{ currentStep.rightTable }}</span>
										<span
											v-if="currentStep.rightAlias"
											class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
										>
											AS {{ currentStep.rightAlias }}
										</span>
									</span>
									<span
										class="shrink-0 text-[10px] font-mono text-gray-400 dark:text-gray-500"
									>
										Destra ({{ rightRows.length }})
									</span>
								</div>

								<div class="overflow-x-auto">
									<table
										class="w-full text-left border-collapse font-mono text-[11px]"
									>
										<thead>
											<tr
												class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/50"
											>
												<th
													v-for="col in rightFields"
													:key="col"
													class="px-2.5 py-1.5 text-[10px] font-semibold whitespace-nowrap"
													:class="
														col === currentStep.rightColumn
															? 'bg-emerald-100/75 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
															: 'text-gray-500 dark:text-gray-400'
													"
												>
													<span class="inline-flex items-center gap-1">
														<Key
															v-if="isColPrimaryKey(currentStep.rightTable, col)"
															:size="9"
															class="text-amber-500 shrink-0"
														/>
														<Link2
															v-else-if="isColForeignKey(currentStep.rightTable, col)"
															:size="9"
															class="text-purple-500 shrink-0"
														/>
														<span>{{ col }}</span>
													</span>
												</th>
												<th
													class="px-2 py-1.5 text-[10px] font-semibold text-right text-gray-400 dark:text-gray-500 whitespace-nowrap"
												>
													Stato
												</th>
											</tr>
										</thead>
										<tbody
											class="divide-y divide-gray-100 dark:divide-gray-800/80"
										>
											<tr
												v-for="(row, rIdx) in rightRows"
												:key="row._ctid ?? rIdx"
												:data-jv-row="`right:${rIdx}`"
												@mouseenter="
													hoveredFocus = { kind: 'right', index: rIdx }
												"
												@mouseleave="hoveredFocus = null"
												@click="
													togglePinFocus({ kind: 'right', index: rIdx })
												"
												class="transition-all duration-150 cursor-pointer"
												:class="
													getSourceRowClass(
														'right',
														rIdx,
														stepMatching.rightStatuses[rIdx] ?? 'excluded',
													)
												"
											>
												<td
													v-for="col in rightFields"
													:key="col"
													class="px-2.5 py-1.5 whitespace-nowrap"
													:class="
														col === currentStep.rightColumn
															? 'font-bold'
															: ''
													"
												>
													<span
														:class="
															row[col] === null ||
															row[col] === undefined
																? 'italic text-sky-600 dark:text-sky-400 font-semibold'
																: ''
														"
													>
														{{ formatCell(row[col]) }}
													</span>
												</td>
												<td
													class="px-2 py-1.5 text-right whitespace-nowrap"
												>
													<span
														v-if="
															stepMatching.rightStatuses[rIdx] ===
															'excluded'
														"
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
													>
														Esclusa
													</span>
													<span
														v-else-if="
															stepMatching.rightStatuses[rIdx] ===
															'preserved-null'
														"
														class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-100 dark:bg-sky-900/70 text-sky-700 dark:text-sky-300"
													>
														<span>NULL</span>
														<ArrowLeft :size="9" />
													</span>
													<span
														v-else-if="
															stepMatching.rightStatuses[rIdx] ===
															'cross'
														"
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
													>
														× {{ leftRows.length }}
													</span>
													<span
														v-else
														class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
													>
														Match
													</span>
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</div>

						<!-- OVERLAY SVG ARCHI BEZIER (DESKTOP md+) -->
						<svg
							v-if="
								computedEdges.length > 0 ||
								computedNullStubs.length > 0
							"
							class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
						>
							<defs>
								<marker
									id="jv-arrow-match"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-emerald-500 dark:fill-emerald-400"
									/>
								</marker>
								<marker
									id="jv-arrow-cross"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-purple-500 dark:fill-purple-400"
									/>
								</marker>
								<marker
									id="jv-arrow-null"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-sky-500 dark:fill-sky-400"
									/>
								</marker>
							</defs>

							<!-- Archi di Match / Cross -->
							<g
								v-for="edge in computedEdges"
								:key="edge.pair.id"
								class="transition-opacity duration-150"
								:class="
									edge.dimmed
										? 'opacity-15'
										: edge.isCrossIdle
											? 'opacity-25'
											: 'opacity-100'
								"
							>
								<!-- Track morbido -->
								<path
									:d="edge.d"
									fill="none"
									:stroke-width="
										edge.highlighted
											? 3.2
											: edge.isCrossIdle
												? 1.2
												: 2.2
									"
									stroke-opacity="0.22"
									:class="
										edge.pair.kind === 'cross'
											? 'stroke-purple-500 dark:stroke-purple-400'
											: 'stroke-emerald-500 dark:stroke-emerald-400'
									"
								/>
								<!-- Linea principale -->
								<path
									:d="edge.d"
									fill="none"
									:stroke-width="
										edge.highlighted
											? 2.4
											: edge.isCrossIdle
												? 1.1
												: 1.8
									"
									:stroke-dasharray="
										edge.dimmed || edge.isCrossIdle
											? undefined
											: '6 5'
									"
									:marker-end="
										edge.isCrossIdle
											? undefined
											: edge.pair.kind === 'cross'
												? 'url(#jv-arrow-cross)'
												: 'url(#jv-arrow-match)'
									"
									:class="[
										edge.pair.kind === 'cross'
											? 'stroke-purple-500 dark:stroke-purple-400'
											: 'stroke-emerald-500 dark:stroke-emerald-400',
										!edge.dimmed && !edge.isCrossIdle
											? 'jv-edge-flow'
											: '',
									]"
								/>
								<!-- Particella luminosa animata -->
								<circle
									v-if="edge.showParticle"
									:key="edge.d"
									:r="edge.highlighted ? 3.2 : 2.6"
									:class="
										edge.pair.kind === 'cross'
											? 'fill-purple-500 dark:fill-purple-400'
											: 'fill-emerald-500 dark:fill-emerald-400'
									"
								>
									<animateMotion
										dur="2s"
										repeatCount="indefinite"
										:path="edge.d"
									/>
								</circle>
							</g>

							<!-- Stub per righe senza corrispondenza preservate (LEFT / RIGHT / FULL) -->
							<g
								v-for="stub in computedNullStubs"
								:key="stub.key"
								class="transition-opacity duration-150"
								:class="stub.dimmed ? 'opacity-20' : 'opacity-100'"
							>
								<path
									:d="stub.d"
									fill="none"
									:stroke-width="stub.highlighted ? 2.4 : 1.8"
									stroke-dasharray="4 4"
									marker-end="url(#jv-arrow-null)"
									class="stroke-sky-500 dark:stroke-sky-400"
								/>
								<circle
									:cx="stub.portX"
									:cy="stub.portY"
									r="3.5"
									stroke-width="2"
									class="fill-white dark:fill-slate-900 stroke-sky-500 dark:stroke-sky-400"
								/>
							</g>

							<!-- Port dot deduplicati lato sinistro -->
							<circle
								v-for="[idx, port] in uniqueLeftPorts"
								:key="`lp-${idx}`"
								:cx="port.x"
								:cy="port.y"
								r="3.5"
								stroke-width="2"
								class="fill-white dark:fill-slate-900 transition-opacity duration-150"
								:class="[
									port.isCross
										? 'stroke-purple-500 dark:stroke-purple-400'
										: 'stroke-emerald-500 dark:stroke-emerald-400',
									port.dimmed ? 'opacity-25' : 'opacity-100',
								]"
							/>

							<!-- Port dot deduplicati lato destro -->
							<circle
								v-for="[idx, port] in uniqueRightPorts"
								:key="`rp-${idx}`"
								:cx="port.x"
								:cy="port.y"
								r="3.5"
								stroke-width="2"
								class="fill-white dark:fill-slate-900 transition-opacity duration-150"
								:class="[
									port.isCross
										? 'stroke-purple-500 dark:stroke-purple-400'
										: 'stroke-emerald-500 dark:stroke-emerald-400',
									port.dimmed ? 'opacity-25' : 'opacity-100',
								]"
							/>
						</svg>

						<!-- PILL NULL NEL CORRIDOIO CENTRALE (ZERO SOVRAPPOSIZIONE CON LE TABELLE) -->
						<div
							v-if="computedNullStubs.length > 0"
							class="hidden md:block absolute inset-0 pointer-events-none z-20"
						>
							<span
								v-for="stub in computedNullStubs"
								:key="`pill-${stub.key}`"
								:style="{
									left: `${stub.pillX}px`,
									top: `${stub.pillY}px`,
								}"
								class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold whitespace-nowrap shadow-xs transition-opacity duration-150 bg-sky-50 dark:bg-sky-950/95 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700"
								:class="stub.dimmed ? 'opacity-20' : 'opacity-100'"
							>
								{{ stub.side === "left" ? "→ NULL" : "NULL ←" }}
							</span>
						</div>
					</div>
				</div>
			</div>

			<!-- 3. TABELLA RISULTATO LIVE SINCRONIZZATA (PGLITE) -->
			<div
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between gap-2 flex-wrap"
				>
					<span
						class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200"
					>
						<Table :size="13" class="text-emerald-500" />
						<span>Risultato Live (PostgreSQL)</span>
					</span>
					<span
						class="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						{{ queryResult.length }}
						{{ queryResult.length === 1 ? "riga" : "righe" }}
					</span>
				</div>

				<div v-if="queryResult.length > 0" class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60"
							>
								<th
									class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 w-10"
								>
									#
								</th>
								<th
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/80"
						>
							<tr
								v-for="(row, rIdx) in queryResult"
								:key="rIdx"
								@mouseenter="
									hoveredFocus = { kind: 'result', index: rIdx }
								"
								@mouseleave="hoveredFocus = null"
								@click="
									togglePinFocus({ kind: 'result', index: rIdx })
								"
								class="transition-all duration-150 cursor-pointer"
								:class="getResultRowClass(rIdx)"
							>
								<td
									class="px-3 py-1.5 text-[10px] text-gray-400 dark:text-gray-500"
								>
									{{ rIdx + 1 }}
								</td>
								<td
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-1.5 whitespace-nowrap"
								>
									<span
										v-if="
											row[col] === null ||
											row[col] === undefined
										"
										class="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70"
									>
										NULL
									</span>
									<span v-else>{{ row[col] }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>

				<div
					v-else
					class="p-6 text-center text-xs text-gray-500 dark:text-gray-400"
				>
					Nessuna riga restituita da questa query.
				</div>
			</div>
		</template>

		<!-- STATO SENZA JOIN: PANORAMICA TABELLE DEL DATASET + INVITO -->
		<template v-else>
			<div
				class="shrink-0 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 space-y-1.5"
			>
				<div
					class="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300"
				>
					<GitMerge :size="15" />
					<span>Nessuna JOIN attiva nell’ultima query</span>
				</div>
				<p class="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
					Scrivi una query con <code class="font-mono font-semibold">INNER JOIN</code>,
					<code class="font-mono font-semibold">LEFT JOIN</code>,
					<code class="font-mono font-semibold">RIGHT JOIN</code> o
					<code class="font-mono font-semibold">CROSS JOIN</code> tra le tabelle qui sotto per vedere gli archi di abbinamento riga per riga.
				</p>
			</div>

			<div
				class="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-3"
			>
				<div
					v-for="tbl in availableDatasetTables"
					:key="tbl"
					class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
				>
					<div
						class="px-3 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
					>
						<span
							class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
						>
							<Table :size="13" class="text-emerald-500" />
							<span>{{ tbl }}</span>
						</span>
						<span
							class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
						>
							{{ tablesData[tbl]?.rows.length ?? 0 }} righe
						</span>
					</div>
					<div class="overflow-x-auto">
						<table
							class="w-full text-left border-collapse font-mono text-[11px]"
						>
							<thead>
								<tr
									class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
								>
									<th
										v-for="col in getTableFields(tbl)"
										:key="col"
										class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
									>
										<span class="inline-flex items-center gap-1">
											<Key
												v-if="isColPrimaryKey(tbl, col)"
												:size="9"
												class="text-amber-500"
											/>
											<Link2
												v-else-if="isColForeignKey(tbl, col)"
												:size="9"
												class="text-purple-500"
											/>
											<span>{{ col }}</span>
										</span>
									</th>
								</tr>
							</thead>
							<tbody
								class="divide-y divide-gray-100 dark:divide-gray-800/70"
							>
								<tr
									v-for="(row, idx) in tablesData[tbl]?.rows ?? []"
									:key="row._ctid ?? idx"
									class="text-gray-700 dark:text-gray-300"
								>
									<td
										v-for="col in getTableFields(tbl)"
										:key="col"
										class="px-2.5 py-1 whitespace-nowrap"
									>
										<span
											:class="
												row[col] === null ||
												row[col] === undefined
													? 'italic text-sky-600 dark:text-sky-400 font-semibold'
													: ''
											"
										>
											{{ formatCell(row[col]) }}
										</span>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<!-- Mostra comunque il risultato della SELECT singola se presente -->
			<div
				v-if="queryResult.length > 0 && !lastError"
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between"
				>
					<span class="text-xs font-semibold text-gray-700 dark:text-gray-200">
						Risultato Query ({{ queryResult.length }} righe)
					</span>
				</div>
				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60"
							>
								<th
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-1.5 text-[10px] uppercase font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/80"
						>
							<tr
								v-for="(row, rIdx) in queryResult"
								:key="rIdx"
								class="text-gray-800 dark:text-gray-200"
							>
								<td
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-1.5 whitespace-nowrap"
								>
									<span
										v-if="
											row[col] === null ||
											row[col] === undefined
										"
										class="italic text-sky-600 dark:text-sky-400 font-semibold"
									>
										NULL
									</span>
									<span v-else>{{ row[col] }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</template>

		<!-- FOOTER HINT QUANDO NON CI SONO ERRORI -->
		<div v-if="!lastError" class="shrink-0 pt-1 text-center">
			<slot name="hint" />
		</div>
	</div>
</template>

<style scoped>
@keyframes jv-dash-flow {
	from {
		stroke-dashoffset: 22;
	}
	to {
		stroke-dashoffset: 0;
	}
}

.jv-edge-flow {
	animation: jv-dash-flow 1.2s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
	.jv-edge-flow {
		animation: none;
	}
}
</style>
