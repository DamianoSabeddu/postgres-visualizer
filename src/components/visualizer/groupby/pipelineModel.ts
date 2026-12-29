import {
	serializeGroupKeyTuple,
	serializeGroupKeyValue,
	type GroupByPipelineSnapshot,
} from "../../../services/db";
import type {
	GroupByAggregateInfo,
	GroupByAnalysis,
	QueryMetadata,
} from "../../../services/ast";
import type {
	AstClauseChip,
	BucketItem,
	ComputedAggregatePill,
	GroupByPipelineError,
	HavingRejectedSummary,
	LabeledRow,
	PipelineNode,
	PipelineStageId,
	PlayerPhaseId,
	SelectedLineageInfo,
} from "./types";

export const STEP_BADGES = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨"] as const;

export const ORDER_COMPARISON_ROWS = [
	{ written: 1, clause: "SELECT", exec: 7, role: "Sceglie colonne e assegna alias" },
	{ written: 2, clause: "FROM", exec: 1, role: "Apre la tabella sorgente" },
	{ written: 3, clause: "JOIN", exec: 2, role: "Abbina le righe tra tabelle" },
	{ written: 4, clause: "WHERE", exec: 3, role: "Filtra righe singole (prima dei bucket)" },
	{
		written: 5,
		clause: "GROUP BY",
		exec: 4,
		role: "Smista le righe nei bucket (+ Step 5 Aggregazioni)",
	},
	{ written: 6, clause: "HAVING", exec: 6, role: "Filtra bucket interi dopo SUM/COUNT" },
	{ written: 7, clause: "ORDER BY", exec: 8, role: "Ordina il risultato (vede gli alias SELECT)" },
	{ written: 8, clause: "LIMIT / OFFSET", exec: 9, role: "Taglia il numero finale di righe" },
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

export interface LabeledPipelineRows {
	allRows: LabeledRow[];
	passedRows: LabeledRow[];
	excludedRows: LabeledRow[];
}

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
		// Aggregazione globale su tutta la tabella (anche con 0 righe sopravvissute a WHERE)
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
	for (const [sig, entry] of map.entries()) {
		const title =
			entry.keyEntries.length === 0
				? "Tutta la tabella"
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
				? "Tutta la tabella"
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

export const matchResultRowsToBuckets = (
	queryResult: Record<string, any>[],
	analysis: GroupByAnalysis | null,
	buckets: BucketItem[],
): (string | null)[] => {
	if (!analysis || buckets.length === 0) {
		return queryResult.map(() => null);
	}
	if (analysis.groupByColumns.length === 0) {
		return queryResult.map(() => "__ALL__");
	}

	const bucketSigSet = new Set(buckets.map((b) => b.signature));

	return queryResult.map((outRow) => {
		const directVals = analysis.groupByColumns.map((col) =>
			readRowValue(outRow, col),
		);
		if (directVals.every((v) => v !== undefined)) {
			const sig = serializeGroupKeyTuple(directVals);
			if (bucketSigSet.has(sig)) return sig;
		}

		const matched = buckets.find((bucket) => {
			if (bucket.havingStatus === "rejected") return false;
			return bucket.keyEntries.every((k) => {
				const targetKey = serializeGroupKeyValue(k.value);
				return Object.values(outRow).some(
					(v) => serializeGroupKeyValue(v) === targetKey,
				);
			});
		});

		return matched?.signature ?? null;
	});
};

export const computeSelectedLineage = (
	selectedSig: string | null,
	buckets: BucketItem[],
): SelectedLineageInfo | null => {
	if (!selectedSig) return null;
	const bucket = buckets.find((b) => b.signature === selectedSig);
	if (!bucket) return null;

	const havingRejectedBuckets: HavingRejectedSummary[] = buckets
		.filter((b) => b.havingStatus === "rejected")
		.map((b) => ({
			signature: b.signature,
			shortLabel: b.shortLabel,
			title: b.title,
			rowCount: b.rows.length,
		}));

	return {
		signature: bucket.signature,
		title: bucket.title,
		shortLabel: bucket.shortLabel,
		contributingRows: bucket.rows,
		excludedSameGroupRows: bucket.excludedSameGroupRows,
		havingRejectedBuckets,
		aggregates: bucket.aggregates,
		havingStatus: bucket.havingStatus,
		isGlobalGroup: bucket.signature === "__ALL__",
	};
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

const extractSqlClauseSnippet = (
	sql: string,
	clauseRegex: RegExp,
): string | null => {
	const match = sql.match(clauseRegex);
	if (!match?.[1]) return null;
	return match[1].replace(/\s+/g, " ").trim().slice(0, 44);
};

export const buildAstClauseChips = (params: {
	analysis: GroupByAnalysis | null;
	queryMeta: QueryMetadata | null;
	resultColumns: string[];
	lastSql: string;
}): AstClauseChip[] => {
	const { analysis, queryMeta, resultColumns, lastSql } = params;
	if (!analysis) return [];

	const chips: AstClauseChip[] = [];

	const selectPreview =
		resultColumns.length > 0
			? resultColumns.join(", ")
			: queryMeta?.selectedColumns?.length
				? queryMeta.selectedColumns.join(", ")
				: analysis.aggregates
						.map((a) => `${a.fn}(${a.arg})`)
						.join(", ") || "*";

	chips.push({
		id: "clause-select",
		clause: analysis.hasDistinct ? "SELECT DISTINCT" : "SELECT",
		summary: selectPreview,
		stageId: "select",
		execStep: 7,
		badge: STEP_BADGES[6],
		active: true,
	});

	if (analysis.fromTable) {
		chips.push({
			id: "clause-from",
			clause: "FROM",
			summary: analysis.fromTable,
			stageId: "from",
			execStep: 1,
			badge: STEP_BADGES[0],
			active: true,
		});
	}

	if (analysis.hasJoin) {
		chips.push({
			id: "clause-join",
			clause: "JOIN",
			summary: analysis.joinSummary || "Tabelle unite",
			stageId: "join",
			execStep: 2,
			badge: STEP_BADGES[1],
			active: true,
		});
	}

	if (analysis.hasWhere || analysis.hasAggregateInWhere) {
		chips.push({
			id: "clause-where",
			clause: "WHERE",
			summary: analysis.whereSummary || "Filtro righe",
			stageId: "where",
			execStep: 3,
			badge: STEP_BADGES[2],
			active: true,
		});
	}

	if (analysis.groupByColumns.length > 0) {
		chips.push({
			id: "clause-groupby",
			clause: "GROUP BY",
			summary: analysis.groupByColumns.join(", "),
			stageId: "groupby",
			execStep: 4,
			badge: STEP_BADGES[3],
			active: true,
		});
	} else if (analysis.aggregates.length > 0) {
		chips.push({
			id: "clause-aggregates",
			clause: "AGGREGAZIONI",
			summary: analysis.aggregates
				.map((a) => `${a.fn}(${a.arg})`)
				.join(", "),
			stageId: "aggregates",
			execStep: 5,
			badge: STEP_BADGES[4],
			active: true,
		});
	}

	if (analysis.hasHaving) {
		chips.push({
			id: "clause-having",
			clause: "HAVING",
			summary: analysis.havingSummary || "Filtro bucket",
			stageId: "having",
			execStep: 6,
			badge: STEP_BADGES[5],
			active: true,
		});
	}

	if (analysis.hasOrderBy) {
		const orderSnippet =
			extractSqlClauseSnippet(
				lastSql,
				/\bORDER\s+BY\s+([\s\S]+?)(?=\bLIMIT\b|\bOFFSET\b|;|$)/i,
			) || "Ordinato";
		chips.push({
			id: "clause-orderby",
			clause: "ORDER BY",
			summary: orderSnippet,
			stageId: "orderby",
			execStep: 8,
			badge: STEP_BADGES[7],
			active: true,
		});
	}

	if (analysis.hasLimit) {
		const limitSnippet =
			extractSqlClauseSnippet(lastSql, /\bLIMIT\s+([^;\n]+)/i) || "Attivo";
		chips.push({
			id: "clause-limit",
			clause: "LIMIT",
			summary: limitSnippet,
			stageId: "limit",
			execStep: 9,
			badge: STEP_BADGES[8],
			active: true,
		});
	}

	return chips;
};

export const buildPipelineNodes = (params: {
	analysis: GroupByAnalysis | null;
	pipelineError: GroupByPipelineError | null;
	hasValidResult: boolean;
	fromCount: number;
	postWhereCount: number;
	excludedWhereCount: number;
	bucketCount: number;
	acceptedBucketsCount: number;
	rejectedBucketsCount: number;
	finalCount: number;
}): PipelineNode[] => {
	const {
		analysis: a,
		pipelineError: err,
		hasValidResult,
		fromCount,
		postWhereCount,
		excludedWhereCount,
		bucketCount,
		acceptedBucketsCount,
		rejectedBucketsCount,
		finalCount,
	} = params;

	const blocked = err?.blockedStage ?? null;
	const errTag = err?.sqlState ? `BLOCCO ${err.sqlState}` : "ERRORE";

	return [
		{
			id: "from",
			step: 1,
			badge: STEP_BADGES[0],
			label: "FROM",
			active: Boolean(a?.fromTable) || blocked === "from",
			blocked: blocked === "from",
			counter:
				blocked === "from"
					? errTag
					: hasValidResult
						? `${fromCount} righe`
						: a?.fromTable || "—",
			writtenRank: 2,
		},
		{
			id: "join",
			step: 2,
			badge: STEP_BADGES[1],
			label: "JOIN",
			active: Boolean(a?.hasJoin) || blocked === "join",
			blocked: blocked === "join",
			counter:
				blocked === "join"
					? errTag
					: a?.hasJoin
						? hasValidResult
							? `${fromCount} unite`
							: a.joinSummary || "attiva"
						: "—",
			writtenRank: 3,
		},
		{
			id: "where",
			step: 3,
			badge: STEP_BADGES[2],
			label: "WHERE",
			active: Boolean(a?.hasWhere) || blocked === "where",
			blocked: blocked === "where",
			counter:
				blocked === "where"
					? errTag
					: a?.hasWhere && hasValidResult
						? excludedWhereCount > 0
							? `${postWhereCount} ok (-${excludedWhereCount})`
							: `${postWhereCount} ok`
						: "—",
			writtenRank: 4,
		},
		{
			id: "groupby",
			step: 4,
			badge: STEP_BADGES[3],
			label: "GROUP BY",
			active:
				Boolean(a && (a.groupByColumns.length > 0 || a.aggregates.length > 0)) ||
				blocked === "groupby",
			blocked: blocked === "groupby",
			counter:
				blocked === "groupby"
					? errTag
					: hasValidResult
						? a?.groupByColumns.length
							? `${bucketCount} bucket`
							: "1 globale"
						: "—",
			writtenRank: 5,
		},
		{
			id: "aggregates",
			step: 5,
			badge: STEP_BADGES[4],
			label: "Aggregazioni",
			active: Boolean(a && a.aggregates.length > 0) || blocked === "aggregates",
			blocked: blocked === "aggregates",
			counter:
				blocked === "aggregates"
					? errTag
					: a?.aggregates.length
						? `${a.aggregates.length} funz.`
						: "—",
			writtenRank: 1,
		},
		{
			id: "having",
			step: 6,
			badge: STEP_BADGES[5],
			label: "HAVING",
			active: Boolean(a?.hasHaving) || blocked === "having",
			blocked: blocked === "having",
			counter:
				blocked === "having"
					? errTag
					: a?.hasHaving && hasValidResult
						? rejectedBucketsCount > 0
							? `${acceptedBucketsCount} ok (-${rejectedBucketsCount})`
							: `${acceptedBucketsCount} ok`
						: "—",
			writtenRank: 6,
		},
		{
			id: "select",
			step: 7,
			badge: STEP_BADGES[6],
			label: "SELECT",
			active: Boolean(a) || blocked === "select",
			blocked: blocked === "select",
			counter:
				blocked === "select"
					? errTag
					: hasValidResult
						? `${finalCount} righe`
						: "—",
			writtenRank: 1,
		},
		{
			id: "orderby",
			step: 8,
			badge: STEP_BADGES[7],
			label: "ORDER BY",
			active: Boolean(a?.hasOrderBy) || blocked === "orderby",
			blocked: blocked === "orderby",
			counter:
				blocked === "orderby"
					? errTag
					: a?.hasOrderBy
						? "Ordinato"
						: "—",
			writtenRank: 7,
		},
		{
			id: "limit",
			step: 9,
			badge: STEP_BADGES[8],
			label: "LIMIT",
			active: Boolean(a?.hasLimit) || blocked === "limit",
			blocked: blocked === "limit",
			counter:
				blocked === "limit"
					? errTag
					: a?.hasLimit
						? `Max ${finalCount}`
						: "—",
			writtenRank: 8,
		},
	];
};
