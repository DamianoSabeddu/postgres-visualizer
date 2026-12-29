import type {
	ForeignKeyAction,
	ForeignKeyRelation,
	TableColumnSchema,
	TableSchema,
	TableSnapshot,
} from "../../../services/db";
import type { DbErrorInfo, RowDiff } from "../../../store/useDbStore";
import { tGlobal } from "../../../i18n";
import type {
	ErColumnsLayout,
	ErEdgeVisualState,
	ParentSelection,
	RelationGraphMeta,
	RowCrossHighlightState,
	TableDiffCounts,
} from "./types";

export const formatColumns = (cols: string[]): string => {
	if (cols.length <= 1) return cols[0] ?? "";
	return `(${cols.join(", ")})`;
};

export const formatRelationSignature = (fk: ForeignKeyRelation): string =>
	`${fk.sourceTable}.${formatColumns(fk.sourceColumns)} ──▶ ${fk.targetTable}.${formatColumns(fk.targetColumns)}`;

export const getOnDeleteBadgeClass = (action: ForeignKeyAction): string => {
	switch (action) {
		case "RESTRICT":
		case "NO ACTION":
			return "bg-amber-100 dark:bg-amber-950/75 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/70";
		case "CASCADE":
			return "bg-rose-100 dark:bg-rose-950/75 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700/70";
		case "SET NULL":
			return "bg-sky-100 dark:bg-sky-950/75 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700/70";
		case "SET DEFAULT":
			return "bg-emerald-100 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/70";
	}
};

export const isFkErrorInfo = (lastError: DbErrorInfo | null): boolean =>
	lastError?.code === "23503" ||
	lastError?.code === "23001" ||
	lastError?.violatedConstraintType === "FOREIGN KEY";

export const findBlockedRelation = (
	lastError: DbErrorInfo | null,
	foreignKeys: ForeignKeyRelation[],
): ForeignKeyRelation | null => {
	if (!isFkErrorInfo(lastError) || !lastError) return null;
	if (lastError.constraint) {
		const exact = foreignKeys.find(
			(fk) => fk.constraintName === lastError.constraint,
		);
		if (exact) return exact;
	}
	const combined = `${lastError.message} ${lastError.detail ?? ""}`;
	return foreignKeys.find((fk) => combined.includes(fk.constraintName)) ?? null;
};

export const isRelationTriggered = (
	fk: ForeignKeyRelation,
	tablesDmlDiffs: Record<string, RowDiff[]>,
): boolean => {
	const parentDiffs = tablesDmlDiffs[fk.targetTable];
	const childDiffs = tablesDmlDiffs[fk.sourceTable];
	if (!parentDiffs || !childDiffs) return false;
	const parentChanged = parentDiffs.some(
		(d) => d.status === "deleted" || d.status === "updated",
	);
	const childChanged = childDiffs.some(
		(d) => d.status === "deleted" || d.status === "updated",
	);
	return parentChanged && childChanged;
};

export const buildRelationGraphMeta = (
	tablesData: Record<string, TableSnapshot>,
	tablesSchemas: Record<string, TableSchema>,
	foreignKeys: ForeignKeyRelation[],
): RelationGraphMeta => {
	const allTableNames = Array.from(
		new Set([...Object.keys(tablesData), ...Object.keys(tablesSchemas)]),
	);

	const outgoingCountByTable = new Map<string, number>();
	for (const fk of foreignKeys) {
		outgoingCountByTable.set(
			fk.sourceTable,
			(outgoingCountByTable.get(fk.sourceTable) ?? 0) + 1,
		);
	}

	const targetTableSet = new Set(foreignKeys.map((fk) => fk.targetTable));

	const getTier = (tableName: string): number => {
		const isTarget = targetTableSet.has(tableName);
		const outCount = outgoingCountByTable.get(tableName) ?? 0;
		if (isTarget && outCount === 0) return 0; // Padre puro
		if (isTarget && outCount > 0) return 1; // Intermedia (Padre & Figlia)
		if (outCount === 1) return 2; // Figlia 1:N
		if (outCount >= 2) return 3; // Tabella Ponte M:N
		return 4; // Standalone
	};

	const orderedTables = [...allTableNames].sort((a, b) => {
		const tierDiff = getTier(a) - getTier(b);
		if (tierDiff !== 0) return tierDiff;
		return a.localeCompare(b);
	});

	const isJunction = (tbl: string) =>
		(outgoingCountByTable.get(tbl) ?? 0) >= 2 && !targetTableSet.has(tbl);

	const left: string[] = [];
	const middle: string[] = [];
	const right: string[] = [];
	const hasJunction = allTableNames.some((t) => isJunction(t));

	for (const tbl of orderedTables) {
		const isTarget = targetTableSet.has(tbl);
		const outCount = outgoingCountByTable.get(tbl) ?? 0;

		if (hasJunction) {
			if (isJunction(tbl)) {
				right.push(tbl);
			} else if (isTarget && outCount === 0) {
				left.push(tbl);
			} else {
				middle.push(tbl);
			}
		} else {
			if (isTarget && outCount === 0) {
				left.push(tbl);
			} else if (outCount > 0) {
				right.push(tbl);
			} else if (left.length === 0) {
				left.push(tbl);
			} else {
				right.push(tbl);
			}
		}
	}

	const erColumns: ErColumnsLayout = { hasJunction, left, middle, right };

	return {
		allTableNames,
		outgoingCountByTable,
		targetTableSet,
		orderedTables,
		erColumns,
	};
};

export const isJunctionTable = (
	graphMeta: RelationGraphMeta,
	tableName: string,
): boolean => {
	const outCount = graphMeta.outgoingCountByTable.get(tableName) ?? 0;
	return outCount >= 2 && !graphMeta.targetTableSet.has(tableName);
};

export const isParentTable = (
	graphMeta: RelationGraphMeta,
	tableName: string,
): boolean => graphMeta.targetTableSet.has(tableName);

export const getTableRoleLabel = (
	graphMeta: RelationGraphMeta,
	tableName: string,
): string | null => {
	const isTarget = graphMeta.targetTableSet.has(tableName);
	const outCount = graphMeta.outgoingCountByTable.get(tableName) ?? 0;
	if (outCount >= 2 && !isTarget) return tGlobal("common.junctionTableRole");
	if (isTarget && outCount === 0) return tGlobal("common.parentTableRole");
	if (outCount > 0 && isTarget) return tGlobal("common.parentAndChildRole");
	if (outCount > 0) return tGlobal("common.childTableRole");
	return null;
};

export const getKeyColumnsForErNode = (
	tablesSchemas: Record<string, TableSchema>,
	tableName: string,
): TableColumnSchema[] => {
	const schema = tablesSchemas[tableName];
	if (!schema) return [];
	const keyCols = schema.columns.filter(
		(c) => c.isPrimaryKey || c.isForeignKey,
	);
	return keyCols.length > 0 ? keyCols : schema.columns.slice(0, 2);
};

export const isFkRelatedToParentSelection = (
	fk: ForeignKeyRelation,
	selection: ParentSelection | null,
	tablesData: Record<string, TableSnapshot>,
): boolean => {
	if (!selection) return false;
	if (fk.targetTable !== selection.tableName) return false;
	if (!fk.targetColumns.includes(selection.pkCol)) return false;
	const colIdx = fk.targetColumns.indexOf(selection.pkCol);
	const childCol = fk.sourceColumns[colIdx] ?? fk.sourceColumns[0];
	if (!childCol) return false;
	const childRows = tablesData[fk.sourceTable]?.rows ?? [];
	return childRows.some(
		(r) => r[childCol] !== null && String(r[childCol]) === selection.value,
	);
};

export const getTableDiffCounts = (
	tablesDmlDiffs: Record<string, RowDiff[]>,
	tableName: string,
): TableDiffCounts => {
	const diffs = tablesDmlDiffs[tableName] ?? [];
	let inserted = 0;
	let updated = 0;
	let deleted = 0;
	for (const d of diffs) {
		if (d.status === "inserted") inserted++;
		else if (d.status === "updated") updated++;
		else if (d.status === "deleted") deleted++;
	}
	return { inserted, updated, deleted, hasAny: inserted + updated + deleted > 0 };
};

export const getPropagationEffectForTable = (
	tableName: string,
	activeTable: string,
	foreignKeys: ForeignKeyRelation[],
	tablesDmlDiffs: Record<string, RowDiff[]>,
): ForeignKeyRelation | null => {
	if (tableName === activeTable) return null;
	const incoming = foreignKeys.filter(
		(fk) =>
			fk.sourceTable === tableName && isRelationTriggered(fk, tablesDmlDiffs),
	);
	return incoming[0] ?? null;
};

export const getTableColumns = (
	tableName: string,
	tablesSchemas: Record<string, TableSchema>,
	tablesData: Record<string, TableSnapshot>,
	tablesDmlDiffs: Record<string, RowDiff[]>,
): string[] => {
	const schema = tablesSchemas[tableName];
	if (schema && schema.columns.length > 0) {
		return schema.columns.map((c) => c.name);
	}
	const snap = tablesData[tableName];
	if (snap && snap.fields.length > 0) {
		return snap.fields;
	}
	const firstDiffRow = tablesDmlDiffs[tableName]?.[0]?.row;
	if (firstDiffRow) {
		return Object.keys(firstDiffRow).filter((k) => k !== "_ctid");
	}
	return [];
};

export const getColumnSchema = (
	tablesSchemas: Record<string, TableSchema>,
	tableName: string,
	colName: string,
): TableColumnSchema | null =>
	tablesSchemas[tableName]?.columns.find((c) => c.name === colName) ?? null;

export const getColumnFkTarget = (
	foreignKeys: ForeignKeyRelation[],
	tableName: string,
	colName: string,
): string | null => {
	const fk = foreignKeys.find(
		(rel) =>
			rel.sourceTable === tableName && rel.sourceColumns.includes(colName),
	);
	if (!fk) return null;
	const idx = fk.sourceColumns.indexOf(colName);
	const targetCol = fk.targetColumns[idx] ?? fk.targetColumns[0] ?? "";
	return `${fk.targetTable}.${targetCol} (ON DELETE ${fk.onDelete})`;
};

export const getPrimaryKeyCol = (
	tablesSchemas: Record<string, TableSchema>,
	tableName: string,
): string | null => tablesSchemas[tableName]?.primaryKeyColumns[0] ?? null;

export const getRowCrossHighlightState = (
	tableName: string,
	row: Record<string, any>,
	selection: ParentSelection | null,
	foreignKeys: ForeignKeyRelation[],
): RowCrossHighlightState => {
	if (!selection) return "none";

	if (tableName === selection.tableName) {
		const val = row[selection.pkCol];
		return val !== null && val !== undefined && String(val) === selection.value
			? "source-selected"
			: "dimmed";
	}

	const matchingFks = foreignKeys.filter(
		(fk) =>
			fk.sourceTable === tableName &&
			fk.targetTable === selection.tableName &&
			fk.targetColumns.includes(selection.pkCol),
	);
	if (matchingFks.length === 0) return "none";

	const isMatched = matchingFks.some((fk) => {
		const idx = fk.targetColumns.indexOf(selection.pkCol);
		const sourceCol = fk.sourceColumns[idx] ?? fk.sourceColumns[0];
		if (!sourceCol) return false;
		const val = row[sourceCol];
		return val !== null && val !== undefined && String(val) === selection.value;
	});

	return isMatched ? "child-matched" : "dimmed";
};

export const isCellCrossHighlighted = (
	tableName: string,
	colName: string,
	row: Record<string, any>,
	selection: ParentSelection | null,
	foreignKeys: ForeignKeyRelation[],
): boolean => {
	if (!selection) return false;
	if (tableName === selection.tableName && colName === selection.pkCol) {
		return row[colName] !== null && String(row[colName]) === selection.value;
	}
	return foreignKeys.some((fk) => {
		if (fk.sourceTable !== tableName || fk.targetTable !== selection.tableName)
			return false;
		const idx = fk.sourceColumns.indexOf(colName);
		if (idx === -1) return false;
		const targetCol = fk.targetColumns[idx] ?? fk.targetColumns[0];
		return (
			targetCol === selection.pkCol &&
			row[colName] !== null &&
			String(row[colName]) === selection.value
		);
	});
};

export const getErStrokeClass = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "stroke-red-500 dark:stroke-red-400";
		case "cascade":
			return "stroke-rose-500 dark:stroke-rose-400";
		case "set-null":
			return "stroke-sky-500 dark:stroke-sky-400";
		case "set-default":
		case "highlight":
			return "stroke-emerald-500 dark:stroke-emerald-400";
		default:
			return "stroke-slate-300 dark:stroke-slate-600";
	}
};

export const getErDotClass = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "fill-red-500 dark:fill-red-400";
		case "cascade":
			return "fill-rose-500 dark:fill-rose-400";
		case "set-null":
			return "fill-sky-500 dark:fill-sky-400";
		case "set-default":
		case "highlight":
			return "fill-emerald-500 dark:fill-emerald-400";
		default:
			return "fill-slate-400 dark:fill-slate-500";
	}
};

export const getErMarkerId = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "rv-arrow-blocked";
		case "cascade":
			return "rv-arrow-cascade";
		case "set-null":
			return "rv-arrow-set-null";
		case "set-default":
			return "rv-arrow-set-default";
		case "highlight":
			return "rv-arrow-highlight";
		default:
			return "rv-arrow-normal";
	}
};

export const getErEdgeBadgeClass = (
	fk: ForeignKeyRelation,
	state: ErEdgeVisualState,
): string => {
	if (state === "blocked") {
		return "bg-red-600 text-white border-red-700 ring-2 ring-red-500/35";
	}
	if (state === "highlight") {
		return "bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-500/30";
	}
	return getOnDeleteBadgeClass(fk.onDelete);
};

export const formatValue = (val: unknown): string => {
	if (val === null || val === undefined) return "NULL";
	if (typeof val === "object") return JSON.stringify(val);
	return String(val);
};

export const isNullValue = (val: unknown): boolean =>
	val === null || val === undefined;

export const getDiffRowClass = (status: RowDiff["status"]): string => {
	switch (status) {
		case "inserted":
			return "bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100";
		case "updated":
			return "bg-amber-50/90 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100";
		case "deleted":
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-80 line-through";
		default:
			return "text-gray-600 dark:text-gray-400 opacity-65";
	}
};
