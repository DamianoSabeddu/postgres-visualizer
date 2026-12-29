import type { GroupByAnalysis, QueryMetadata } from "../../../services/ast";
import { tGlobal } from "../../../i18n";
import { STEP_BADGES } from "./formatters";
import type {
	AstClauseChip,
	GroupByPipelineError,
	PipelineNode,
} from "./types";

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
			summary:
				analysis.joinSummary ||
				tGlobal("visualizers.groupby.clauseFallbacks.joinedTables"),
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
			summary:
				analysis.whereSummary ||
				tGlobal("visualizers.groupby.clauseFallbacks.rowFilter"),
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
			clause: tGlobal(
				"visualizers.groupby.clauseFallbacks.aggregatesClause",
			),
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
			summary:
				analysis.havingSummary ||
				tGlobal("visualizers.groupby.clauseFallbacks.bucketFilter"),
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
			) || tGlobal("visualizers.groupby.clauseFallbacks.sorted");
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
			extractSqlClauseSnippet(lastSql, /\bLIMIT\s+([^;\n]+)/i) ||
			tGlobal("visualizers.groupby.clauseFallbacks.active");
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
	const errTag = err?.sqlState
		? tGlobal("visualizers.groupby.nodeCounters.blockTag", {
				code: err.sqlState,
			})
		: tGlobal("visualizers.groupby.nodeCounters.errorTag");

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
						? tGlobal("visualizers.groupby.nodeCounters.rows", {
								count: fromCount,
							})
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
							? tGlobal("visualizers.groupby.nodeCounters.joined", {
									count: fromCount,
								})
							: a.joinSummary ||
								tGlobal("visualizers.groupby.nodeCounters.active")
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
							? tGlobal(
									"visualizers.groupby.nodeCounters.okExcluded",
									{
										count: postWhereCount,
										excluded: excludedWhereCount,
									},
								)
							: tGlobal("visualizers.groupby.nodeCounters.ok", {
									count: postWhereCount,
								})
						: "—",
			writtenRank: 4,
		},
		{
			id: "groupby",
			step: 4,
			badge: STEP_BADGES[3],
			label: "GROUP BY",
			active:
				Boolean(
					a && (a.groupByColumns.length > 0 || a.aggregates.length > 0),
				) || blocked === "groupby",
			blocked: blocked === "groupby",
			counter:
				blocked === "groupby"
					? errTag
					: hasValidResult
						? a?.groupByColumns.length
							? tGlobal("visualizers.groupby.nodeCounters.buckets", {
									count: bucketCount,
								})
							: tGlobal(
									"visualizers.groupby.nodeCounters.oneGlobal",
								)
						: "—",
			writtenRank: 5,
		},
		{
			id: "aggregates",
			step: 5,
			badge: STEP_BADGES[4],
			label: tGlobal("visualizers.groupby.nodeLabels.aggregates"),
			active: Boolean(a && a.aggregates.length > 0) || blocked === "aggregates",
			blocked: blocked === "aggregates",
			counter:
				blocked === "aggregates"
					? errTag
					: a?.aggregates.length
						? tGlobal("visualizers.groupby.nodeCounters.funcs", {
								count: a.aggregates.length,
							})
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
							? tGlobal(
									"visualizers.groupby.nodeCounters.okExcluded",
									{
										count: acceptedBucketsCount,
										excluded: rejectedBucketsCount,
									},
								)
							: tGlobal("visualizers.groupby.nodeCounters.ok", {
									count: acceptedBucketsCount,
								})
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
						? tGlobal("visualizers.groupby.nodeCounters.rows", {
								count: finalCount,
							})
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
						? tGlobal("visualizers.groupby.nodeCounters.sorted")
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
						? tGlobal("visualizers.groupby.nodeCounters.maxCount", {
								count: finalCount,
							})
						: "—",
			writtenRank: 8,
		},
	];
};
