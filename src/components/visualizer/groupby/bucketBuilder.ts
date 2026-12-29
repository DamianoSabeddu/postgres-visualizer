import {
	serializeGroupKeyTuple,
	serializeGroupKeyValue,
	type GroupByPipelineSnapshot,
} from "../../../services/db";
import type { GroupByAggregateInfo, GroupByAnalysis } from "../../../services/ast";
import { tGlobal } from "../../../i18n";
import { formatDisplayNumber, readRowValue } from "./formatters";
import type { BucketItem, ComputedAggregatePill, LabeledRow } from "./types";

export interface LabeledPipelineRows {
	allRows: LabeledRow[];
	passedRows: LabeledRow[];
	excludedRows: LabeledRow[];
}

export const computeAggregateForRows = (
	agg: GroupByAggregateInfo,
	rows: Record<string, any>[],
): ComputedAggregatePill => {
	const distinctPrefix = agg.distinct ? "DISTINCT " : "";
	const label = `${agg.fn}(${distinctPrefix}${agg.arg})`;

	if (agg.fn === "COUNT") {
		if (agg.arg === "*") {
			return {
				label,
				alias: agg.alias,
				valueText: String(rows.length),
				fn: agg.fn,
			};
		}
		const nonNull = rows
			.map((r) => readRowValue(r, agg.arg))
			.filter((v) => v !== null && v !== undefined);
		const count = agg.distinct
			? new Set(nonNull.map((v) => serializeGroupKeyValue(v))).size
			: nonNull.length;
		return {
			label,
			alias: agg.alias,
			valueText: String(count),
			fn: agg.fn,
		};
	}

	const rawNonNull = rows
		.map((r) => readRowValue(r, agg.arg))
		.filter((v) => v !== null && v !== undefined && String(v).trim() !== "");

	if (rawNonNull.length === 0) {
		return {
			label,
			alias: agg.alias,
			valueText: "NULL",
			fn: agg.fn,
		};
	}

	const numericValues = rawNonNull
		.map((v) => Number(v))
		.filter((n) => !Number.isNaN(n));

	if (agg.fn === "SUM" || agg.fn === "AVG") {
		if (numericValues.length === 0) {
			return { label, alias: agg.alias, valueText: "NULL", fn: agg.fn };
		}
		const targetNums = agg.distinct
			? Array.from(new Set(numericValues))
			: numericValues;
		const sum = targetNums.reduce((acc, n) => acc + n, 0);
		const out = agg.fn === "SUM" ? sum : sum / targetNums.length;
		return {
			label,
			alias: agg.alias,
			valueText: formatDisplayNumber(out),
			fn: agg.fn,
		};
	}

	if (numericValues.length === rawNonNull.length) {
		const out =
			agg.fn === "MIN"
				? Math.min(...numericValues)
				: Math.max(...numericValues);
		return {
			label,
			alias: agg.alias,
			valueText: formatDisplayNumber(out),
			fn: agg.fn,
		};
	}

	const sortedStrings = rawNonNull.map((v) => String(v)).sort();
	const out =
		agg.fn === "MIN"
			? (sortedStrings[0] ?? "NULL")
			: (sortedStrings[sortedStrings.length - 1] ?? "NULL");
	return {
		label,
		alias: agg.alias,
		valueText: out,
		fn: agg.fn,
	};
};

export const buildLabeledPipelineRows = (
	preWhereRows: Record<string, any>[],
	snapshot: GroupByPipelineSnapshot | null,
	analysis: GroupByAnalysis | null,
): LabeledPipelineRows => {
	const groupCols = analysis?.groupByColumns ?? [];

	const computeSignature = (
		row: Record<string, any>,
		keyObj?: Record<string, any>,
	): string => {
		if (groupCols.length === 0) return "__ALL__";
		const vals = groupCols.map((col) =>
			keyObj && col in keyObj ? keyObj[col] : readRowValue(row, col),
		);
		return serializeGroupKeyTuple(vals);
	};

	if (!snapshot) {
		const allRows: LabeledRow[] = preWhereRows.map((row, index) => ({
			rowKey: `r-${index}`,
			index,
			row,
			excluded: false,
			bucketSignature: computeSignature(row),
		}));
		return { allRows, passedRows: allRows, excludedRows: [] };
	}

	const postKeyByRow = new Map<Record<string, any>, Record<string, any>>();
	snapshot.postWhereRows.forEach((row, idx) => {
		const keyObj = snapshot.postWhereGroupKeys[idx];
		if (keyObj) postKeyByRow.set(row, keyObj);
	});

	const excludedKeyByRow = new Map<Record<string, any>, Record<string, any>>();
	const excludedSet = new Set<Record<string, any>>();
	snapshot.excludedWhereRows.forEach((row, idx) => {
		excludedSet.add(row);
		const keyObj = snapshot.excludedWhereGroupKeys?.[idx];
		if (keyObj) excludedKeyByRow.set(row, keyObj);
	});

	const allRows: LabeledRow[] = [];
	const passedRows: LabeledRow[] = [];
	const excludedRows: LabeledRow[] = [];

	snapshot.preWhereRows.forEach((row, index) => {
		const excluded = excludedSet.has(row);
		const keyObj = excluded ? excludedKeyByRow.get(row) : postKeyByRow.get(row);
		const item: LabeledRow = {
			rowKey: `r-${index}`,
			index,
			row,
			excluded,
			bucketSignature: computeSignature(row, keyObj),
		};
		allRows.push(item);
		if (excluded) {
			excludedRows.push(item);
		} else {
			passedRows.push(item);
		}
	});

	return { allRows, passedRows, excludedRows };
};

export const buildBuckets = (params: {
	analysis: GroupByAnalysis | null;
	labeledRows: LabeledPipelineRows;
	snapshot: GroupByPipelineSnapshot | null;
	queryResult: Record<string, any>[];
	hasError: boolean;
}): BucketItem[] => {
	const { analysis, labeledRows, snapshot, queryResult, hasError } = params;
	if (!analysis || hasError) return [];

	const groupCols = analysis.groupByColumns;
	const admittedKeys = snapshot?.admittedHavingKeys ?? null;
	const admittedSet = admittedKeys !== null ? new Set(admittedKeys) : null;

	const postKeyByRow = new Map<Record<string, any>, Record<string, any>>();
	if (snapshot) {
		snapshot.postWhereRows.forEach((r, idx) => {
			const k = snapshot.postWhereGroupKeys[idx];
			if (k) postKeyByRow.set(r, k);
		});
	}

	const excludedBySig = new Map<string, LabeledRow[]>();
	for (const exRow of labeledRows.excludedRows) {
		const list = excludedBySig.get(exRow.bucketSignature);
		if (list) list.push(exRow);
		else excludedBySig.set(exRow.bucketSignature, [exRow]);
	}

	const map = new Map<
		string,
		{ keyEntries: { col: string; value: any }[]; rows: LabeledRow[] }
	>();

	if (groupCols.length === 0) {
		map.set("__ALL__", {
			keyEntries: [],
			rows: [...labeledRows.passedRows],
		});
	} else {
		for (const item of labeledRows.passedRows) {
			const keyObj = postKeyByRow.get(item.row);
			const keyEntries = groupCols.map((col) => ({
				col,
				value:
					keyObj && col in keyObj ? keyObj[col] : readRowValue(item.row, col),
			}));
			const sig = item.bucketSignature;
			const existing = map.get(sig);
			if (existing) {
				existing.rows.push(item);
			} else {
				map.set(sig, { keyEntries, rows: [item] });
			}
		}
	}

	const list: BucketItem[] = [];
	const wholeTableLabel = tGlobal("visualizers.groupby.wholeTable");
	for (const [sig, entry] of map.entries()) {
		const title =
			entry.keyEntries.length === 0
				? wholeTableLabel
				: entry.keyEntries
						.map((k) => {
							const formatted =
								k.value === null || k.value === undefined
									? "NULL"
									: `'${String(k.value)}'`;
							return `${k.col} = ${formatted}`;
						})
						.join(" · ");

		const shortLabel =
			entry.keyEntries.length === 0
				? wholeTableLabel
				: entry.keyEntries
						.map((k) =>
							k.value === null || k.value === undefined
								? "NULL"
								: String(k.value),
						)
						.join(" · ");

		const rawRows = entry.rows.map((r) => r.row);
		const computedAggs = analysis.aggregates.map((agg) =>
			computeAggregateForRows(agg, rawRows),
		);

		let havingStatus: BucketItem["havingStatus"] = "none";
		if (analysis.hasHaving) {
			if (admittedSet !== null) {
				havingStatus = admittedSet.has(sig) ? "accepted" : "rejected";
			} else {
				const foundInOutput = queryResult.some((outRow) => {
					if (entry.keyEntries.length === 0) return true;
					return entry.keyEntries.every((k) => {
						const targetKey = serializeGroupKeyValue(k.value);
						const direct = readRowValue(outRow, k.col);
						if (direct !== undefined) {
							return serializeGroupKeyValue(direct) === targetKey;
						}
						return Object.values(outRow).some(
							(v) => serializeGroupKeyValue(v) === targetKey,
						);
					});
				});
				havingStatus = foundInOutput ? "accepted" : "rejected";
			}
		}

		list.push({
			signature: sig,
			keyEntries: entry.keyEntries,
			title,
			shortLabel,
			rows: entry.rows,
			excludedSameGroupRows: excludedBySig.get(sig) ?? [],
			aggregates: computedAggs,
			havingStatus,
		});
	}

	return list;
};
