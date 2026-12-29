import type { ForeignKeyRelation, TableSnapshot } from "../../../services/db";
import type { JoinAnalysis, JoinClauseInfo, JoinType } from "../../../services/ast";
import { tGlobal } from "../../../i18n";
import type {
	MatchPair,
	ResolvedJoinStep,
	RowMatchStatus,
	SpotlightSets,
	StepMatchingResult,
} from "./types";

export const getTableFields = (
	tablesData: Record<string, TableSnapshot>,
	tableName: string,
): string[] => {
	const snap = tablesData[tableName];
	if (snap && snap.fields.length > 0) return snap.fields;
	const firstRow = snap?.rows[0];
	if (firstRow) {
		return Object.keys(firstRow).filter((k) => k !== "_ctid");
	}
	return [];
};

export const buildAliasMaps = (joinAnalysis: JoinAnalysis | null) => {
	const aliasToTable = new Map<string, string>();
	const tableToAlias = new Map<string, string>();
	if (!joinAnalysis) return { aliasToTable, tableToAlias };

	aliasToTable.set(
		joinAnalysis.baseTable.name.toLowerCase(),
		joinAnalysis.baseTable.name,
	);
	if (joinAnalysis.baseTable.alias) {
		aliasToTable.set(
			joinAnalysis.baseTable.alias.toLowerCase(),
			joinAnalysis.baseTable.name,
		);
		tableToAlias.set(
			joinAnalysis.baseTable.name,
			joinAnalysis.baseTable.alias,
		);
	}
	for (const j of joinAnalysis.joins) {
		aliasToTable.set(j.table.toLowerCase(), j.table);
		if (j.alias) {
			aliasToTable.set(j.alias.toLowerCase(), j.table);
			tableToAlias.set(j.table, j.alias);
		}
	}
	return { aliasToTable, tableToAlias };
};

const resolveTableQualifier = (
	qualifier: string | undefined,
	aliasToTable: Map<string, string>,
	tablesData: Record<string, TableSnapshot>,
): string | null => {
	if (!qualifier) return null;
	const resolved = aliasToTable.get(qualifier.toLowerCase());
	if (resolved) return resolved;
	const direct = Object.keys(tablesData).find(
		(t) => t.toLowerCase() === qualifier.toLowerCase(),
	);
	return direct ?? null;
};

const resolveJoinColumnsForStep = (
	join: JoinClauseInfo,
	leftTable: string,
	rightTable: string,
	aliasToTable: Map<string, string>,
	tablesData: Record<string, TableSnapshot>,
): { leftColumn: string | null; rightColumn: string | null } => {
	const on = join.onCondition;
	if (!on || join.type === "CROSS") {
		return { leftColumn: null, rightColumn: null };
	}

	const leftFields = getTableFields(tablesData, leftTable);
	const rightFields = getTableFields(tablesData, rightTable);
	const qualA = resolveTableQualifier(on.leftTable, aliasToTable, tablesData);
	const qualB = resolveTableQualifier(on.rightTable, aliasToTable, tablesData);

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

export const buildJoinSteps = (
	joinAnalysis: JoinAnalysis | null,
	tablesData: Record<string, TableSnapshot>,
	foreignKeys: ForeignKeyRelation[],
): ResolvedJoinStep[] => {
	if (!joinAnalysis || joinAnalysis.joins.length === 0) return [];

	const { aliasToTable, tableToAlias } = buildAliasMaps(joinAnalysis);
	const seenTables: string[] = [joinAnalysis.baseTable.name];
	const steps: ResolvedJoinStep[] = [];

	for (let i = 0; i < joinAnalysis.joins.length; i++) {
		const join = joinAnalysis.joins[i]!;
		const rightTable = join.table;
		let leftTable = seenTables[seenTables.length - 1] ?? joinAnalysis.baseTable.name;

		if (i === 0) {
			leftTable = joinAnalysis.baseTable.name;
		} else {
			const on = join.onCondition;
			const qualA = resolveTableQualifier(on?.leftTable, aliasToTable, tablesData);
			const qualB = resolveTableQualifier(on?.rightTable, aliasToTable, tablesData);

			if (qualA && qualA !== rightTable && seenTables.includes(qualA)) {
				leftTable = qualA;
			} else if (
				qualB &&
				qualB !== rightTable &&
				seenTables.includes(qualB)
			) {
				leftTable = qualB;
			} else if (on) {
				const candidate = [...seenTables].reverse().find((tbl) => {
					const fields = getTableFields(tablesData, tbl);
					return (
						(on.leftColumn && fields.includes(on.leftColumn)) ||
						(on.rightColumn && fields.includes(on.rightColumn))
					);
				});
				if (candidate) leftTable = candidate;
			} else {
				const fkMatch = foreignKeys.find(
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
			aliasToTable,
			tablesData,
		);

		const leftAlias = tableToAlias.get(leftTable);
		const rightAlias = join.alias ?? tableToAlias.get(rightTable);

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
};

export const computeStepMatching = (
	step: ResolvedJoinStep | null,
	lRows: Record<string, any>[],
	rRows: Record<string, any>[],
): StepMatchingResult => {
	if (!step) {
		return {
			pairs: [],
			leftStatuses: [],
			rightStatuses: [],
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
};

export const getJoinTypeMeta = (type: JoinType) => {
	switch (type) {
		case "CROSS":
			return {
				label: tGlobal("visualizers.join.types.CROSS.label"),
				subtitle: tGlobal("visualizers.join.types.CROSS.subtitle"),
				badgeClass:
					"bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700/70",
			};
		case "LEFT":
			return {
				label: tGlobal("visualizers.join.types.LEFT.label"),
				subtitle: tGlobal("visualizers.join.types.LEFT.subtitle"),
				badgeClass:
					"bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700/70",
			};
		case "RIGHT":
			return {
				label: tGlobal("visualizers.join.types.RIGHT.label"),
				subtitle: tGlobal("visualizers.join.types.RIGHT.subtitle"),
				badgeClass:
					"bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700/70",
			};
		case "FULL":
			return {
				label: tGlobal("visualizers.join.types.FULL.label"),
				subtitle: tGlobal("visualizers.join.types.FULL.subtitle"),
				badgeClass:
					"bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700/70",
			};
		case "INNER":
		default:
			return {
				label: tGlobal("visualizers.join.types.INNER.label"),
				subtitle: tGlobal("visualizers.join.types.INNER.subtitle"),
				badgeClass:
					"bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/70",
			};
	}
};

export const isColForeignKey = (
	foreignKeys: ForeignKeyRelation[],
	tableName: string,
	colName: string,
): boolean =>
	foreignKeys.some(
		(fk) => fk.sourceTable === tableName && fk.sourceColumns.includes(colName),
	);

export const isColPrimaryKey = (
	foreignKeys: ForeignKeyRelation[],
	tableName: string,
	colName: string,
): boolean => {
	if (colName === "id") return true;
	return foreignKeys.some(
		(fk) => fk.targetTable === tableName && fk.targetColumns.includes(colName),
	);
};

export const getSourceRowClass = (
	side: "left" | "right",
	rowIndex: number,
	status: RowMatchStatus,
	spotlight: SpotlightSets,
	joinType?: JoinType,
): string => {
	const isSelected =
		side === "left"
			? spotlight.leftIndices.has(rowIndex)
			: spotlight.rightIndices.has(rowIndex);

	if (spotlight.active) {
		if (isSelected) {
			if (status === "preserved-null") {
				return "bg-sky-100/95 dark:bg-sky-900/55 text-sky-950 dark:text-sky-100 ring-1 ring-inset ring-sky-400 dark:ring-sky-500 font-semibold";
			}
			if (joinType === "CROSS") {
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

export const getResultRowClass = (
	rIdx: number,
	row: Record<string, any> | undefined,
	spotlight: SpotlightSets,
	joinType?: JoinType,
): string => {
	const isSelected = spotlight.resultIndices.has(rIdx);
	const hasNull = Object.values(row ?? {}).some(
		(v) => v === null || v === undefined,
	);

	if (spotlight.active) {
		if (isSelected) {
			return hasNull
				? "bg-sky-100/95 dark:bg-sky-900/55 text-sky-950 dark:text-sky-100 ring-1 ring-inset ring-sky-400 dark:ring-sky-500 font-semibold"
				: joinType === "CROSS"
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

export const formatCell = (val: unknown): string => {
	if (val === null || val === undefined) return "NULL";
	return String(val);
};
