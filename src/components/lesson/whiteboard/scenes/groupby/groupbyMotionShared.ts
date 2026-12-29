import type {
	GroupByMotionBucket,
	GroupByMotionCategory,
	GroupByMotionMode,
	GroupByMotionRow,
	OrderClauseItem,
	OrderFunnelStep,
} from "../../../../../curriculum/types";

export const isAggMode = (mode: GroupByMotionMode) =>
	mode === "agg-table" ||
	mode === "agg-count" ||
	mode === "agg-max" ||
	mode === "agg-null-count";

export const isGroupByMode = (mode: GroupByMotionMode) =>
	mode === "groupby-source" ||
	mode === "groupby-split" ||
	mode === "groupby-calc";

export const isHavingMode = (mode: GroupByMotionMode) =>
	mode === "having-ready" ||
	mode === "having-gate" ||
	mode === "having-result";

export const isOrderMode = (mode: GroupByMotionMode) =>
	mode === "order-compare" || mode === "order-recap";

export const buildRowsById = (rows: GroupByMotionRow[]) => {
	const map = new Map<string, GroupByMotionRow>();
	for (const r of rows) map.set(r.id, r);
	return map;
};

export const getBucketRows = (
	bucket: GroupByMotionBucket,
	rowsById: Map<string, GroupByMotionRow>,
): GroupByMotionRow[] =>
	bucket.rowIds
		.map((id) => rowsById.get(id))
		.filter((r): r is GroupByMotionRow => Boolean(r));

export const getCategoryBadgeClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-100/90 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border-sky-300/80 dark:border-sky-700/70";
		case "Hardware":
			return "bg-amber-100/90 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 border-amber-300/80 dark:border-amber-700/70";
		case "Servizi":
			return "bg-purple-100/90 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200 border-purple-300/80 dark:border-purple-700/70";
	}
};

export const getCategoryDotClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-500 dark:bg-sky-400";
		case "Hardware":
			return "bg-amber-500 dark:bg-amber-400";
		case "Servizi":
			return "bg-purple-500 dark:bg-purple-400";
	}
};

export const getCategoryBucketHeaderClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-50/85 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/60";
		case "Hardware":
			return "bg-amber-50/85 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/60";
		case "Servizi":
			return "bg-purple-50/85 dark:bg-purple-950/40 border-purple-200/80 dark:border-purple-800/60";
	}
};

export const getOrderAccentBadgeClass = (accent: OrderClauseItem["accent"]) => {
	switch (accent) {
		case "amber":
			return "bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700";
		case "rose":
			return "bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700";
		case "purple":
			return "bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border-purple-300 dark:border-purple-700";
		case "sky":
			return "bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700";
		case "emerald":
			return "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700";
		default:
			return "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700";
	}
};

export const getFunnelBarClass = (accent: OrderFunnelStep["accent"]) => {
	switch (accent) {
		case "rose":
			return "bg-rose-100/90 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200";
		case "emerald":
			return "bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200";
		case "purple":
			return "bg-purple-100/90 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800 text-purple-900 dark:text-purple-200";
		case "amber":
			return "bg-amber-100/90 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200";
		case "sky":
			return "bg-sky-100/90 dark:bg-sky-950/60 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200";
		default:
			return "bg-gray-100 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200";
	}
};
