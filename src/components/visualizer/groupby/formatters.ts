import type { GroupByAggregateInfo, GroupByAnalysis } from "../../../services/ast";
import { tGlobal } from "../../../i18n";
import type { PipelineStageId, PlayerPhaseId } from "./types";

export const STEP_BADGES = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨"] as const;

export const getOrderComparisonRows = () =>
	[
		{
			written: 1,
			clause: "SELECT",
			exec: 7,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.select"),
		},
		{
			written: 2,
			clause: "FROM",
			exec: 1,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.from"),
		},
		{
			written: 3,
			clause: "JOIN",
			exec: 2,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.join"),
		},
		{
			written: 4,
			clause: "WHERE",
			exec: 3,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.where"),
		},
		{
			written: 5,
			clause: "GROUP BY",
			exec: 4,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.groupby"),
		},
		{
			written: 6,
			clause: "HAVING",
			exec: 6,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.having"),
		},
		{
			written: 7,
			clause: "ORDER BY",
			exec: 8,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.orderby"),
		},
		{
			written: 8,
			clause: "LIMIT / OFFSET",
			exec: 9,
			role: tGlobal("visualizers.groupby.orderComparisonRoles.limit"),
		},
	] as const;

export const stripQualifier = (col: string): string => {
	const cleaned = col.replace(/"/g, "").trim();
	const dotIdx = cleaned.lastIndexOf(".");
	return dotIdx >= 0 ? cleaned.slice(dotIdx + 1) : cleaned;
};

export const readRowValue = (row: Record<string, any>, rawCol: string): any => {
	const clean = rawCol.replace(/"/g, "").trim();
	if (clean in row) return row[clean];
	const bare = stripQualifier(clean);
	if (bare in row) return row[bare];
	const lowerBare = bare.toLowerCase();
	const foundKey = Object.keys(row).find((k) => k.toLowerCase() === lowerBare);
	return foundKey ? row[foundKey] : undefined;
};

export const formatDisplayNumber = (value: number): string => {
	if (!Number.isFinite(value)) return "NULL";
	if (Number.isInteger(value)) return String(value);
	return Number(value.toFixed(2)).toString();
};

export const formatCellValue = (val: any): string => {
	if (val === null || val === undefined) return "NULL";
	if (typeof val === "number") return formatDisplayNumber(val);
	return String(val);
};

export const getAggregatePillClass = (fn: GroupByAggregateInfo["fn"]): string => {
	switch (fn) {
		case "COUNT":
			return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60";
		case "SUM":
			return "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60";
		case "AVG":
			return "bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60";
		case "MIN":
		case "MAX":
			return "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60";
	}
};

export const mapStageToPlayerPhase = (stage: PipelineStageId): PlayerPhaseId => {
	switch (stage) {
		case "from":
		case "join":
			return "from";
		case "where":
			return "where";
		case "groupby":
			return "groupby";
		case "aggregates":
			return "aggregates";
		case "having":
			return "having";
		case "select":
		case "orderby":
		case "limit":
			return "result";
	}
};

export const pickBucketMiniColumns = (
	previewRowColumns: string[],
	analysis: GroupByAnalysis | null,
): string[] => {
	if (previewRowColumns.length === 0) return [];
	const priority: string[] = [];
	const pushIfExists = (name: string) => {
		const bare = stripQualifier(name);
		const found = previewRowColumns.find(
			(c) => c.toLowerCase() === bare.toLowerCase(),
		);
		if (found && !priority.includes(found)) priority.push(found);
	};

	if (analysis) {
		for (const agg of analysis.aggregates) {
			if (agg.arg && agg.arg !== "*") pushIfExists(agg.arg);
		}
	}
	for (const nice of [
		"stato",
		"nome",
		"categoria",
		"importo",
		"codice_promo",
		"area",
		"id",
	]) {
		pushIfExists(nice);
	}
	for (const c of previewRowColumns) {
		if (!priority.includes(c)) priority.push(c);
	}
	return priority.slice(0, 4);
};
