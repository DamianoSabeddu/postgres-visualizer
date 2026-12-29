import type { GroupByAnalysis, QueryMetadata } from "../../../services/ast";
import {
	extractMissingColumnName,
	extractMissingTableName,
	resolveSqlErrorHeadline,
	resolveSqlErrorTip,
	type DbErrorInfo,
	type SqlErrorMessageKey,
} from "../../../services/sqlErrorCatalog";
import type { GroupByPipelineError, PipelineStageId } from "./types";

const STAGE_TITLES: Record<PipelineStageId | "syntax", string> = {
	syntax: "Sintassi SQL",
	from: "Step 1 · FROM",
	join: "Step 2 · JOIN",
	where: "Step 3 · WHERE",
	groupby: "Step 4 · GROUP BY",
	aggregates: "Step 5 · Aggregazioni",
	having: "Step 6 · HAVING",
	select: "Step 7 · SELECT",
	orderby: "Step 8 · ORDER BY",
	limit: "Step 9 · LIMIT",
};

const containsIdentifier = (
	source: string | null | undefined,
	ident: string,
): boolean => {
	if (!source || !ident) return false;
	const escaped = ident.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`(^|[^a-zA-Z0-9_])${escaped}([^a-zA-Z0-9_]|$)`, "i").test(
		source,
	);
};

const detectUndefinedColumnStage = (
	missingCol: string | null,
	analysis: GroupByAnalysis | null,
	queryMeta: QueryMetadata | null,
	lastSql: string,
): PipelineStageId => {
	if (missingCol) {
		const bare = missingCol.includes(".")
			? missingCol.split(".").pop() || missingCol
			: missingCol;

		if (
			containsIdentifier(analysis?.whereSummary, bare) ||
			containsIdentifier(queryMeta?.whereSql, bare)
		) {
			return "where";
		}
		if (analysis?.groupByColumns.some((c) => containsIdentifier(c, bare))) {
			return "groupby";
		}
		if (containsIdentifier(analysis?.havingSummary, bare)) {
			return "having";
		}
		if (analysis?.aggregates.some((a) => containsIdentifier(a.arg, bare))) {
			return "aggregates";
		}
		const orderMatch = lastSql.match(
			/\bORDER\s+BY\s+([\s\S]+?)(?=\bLIMIT\b|\bOFFSET\b|;|$)/i,
		);
		if (orderMatch?.[1] && containsIdentifier(orderMatch[1], bare)) {
			return "orderby";
		}
	}
	return "select";
};

const detectSyntaxClauseStage = (message: string): PipelineStageId | "syntax" => {
	const nearMatch = message.match(/near\s+"([^"]+)"/i);
	const token = nearMatch?.[1]?.toUpperCase() ?? "";
	if (token === "FROM") return "from";
	if (token === "JOIN" || token === "ON") return "join";
	if (token === "WHERE") return "where";
	if (token === "GROUP") return "groupby";
	if (token === "HAVING") return "having";
	if (token === "ORDER") return "orderby";
	if (token === "LIMIT" || token === "OFFSET") return "limit";
	return "syntax";
};

export const mapGroupByPipelineError = (
	lastError: DbErrorInfo | null,
	analysis: GroupByAnalysis | null,
	queryMeta: QueryMetadata | null,
	lastSql: string,
): GroupByPipelineError | null => {
	if (!lastError) return null;

	const code = lastError.code;
	const msg = lastError.message || "Errore durante l'esecuzione della query.";

	// 1. SQLSTATE 42803 — Regola GROUP BY o aggregazione dentro WHERE
	if (code === "42803") {
		const isAggregateInWhere =
			/aggregate functions are not allowed in where/i.test(msg) ||
			Boolean(analysis?.hasAggregateInWhere);

		if (isAggregateInWhere) {
			const key: SqlErrorMessageKey = "sqlError.42803.aggregateInWhere";
			return {
				blockedStage: "where",
				stageTitle: STAGE_TITLES.where,
				sqlState: "42803",
				headline: resolveSqlErrorHeadline(key),
				tip: lastError.friendlyExplanation || resolveSqlErrorTip(key),
				rawMessage: msg,
				detail: lastError.detail,
			};
		}

		if (/aggregate functions are not allowed in group by/i.test(msg)) {
			const key: SqlErrorMessageKey = "sqlError.42803.aggregateInGroupBy";
			return {
				blockedStage: "groupby",
				stageTitle: STAGE_TITLES.groupby,
				sqlState: "42803",
				headline: resolveSqlErrorHeadline(key),
				tip: resolveSqlErrorTip(key),
				rawMessage: msg,
				detail: lastError.detail,
			};
		}

		const key: SqlErrorMessageKey = "sqlError.42803.generic";
		return {
			blockedStage: "groupby",
			stageTitle: STAGE_TITLES.groupby,
			sqlState: "42803",
			headline: resolveSqlErrorHeadline(key),
			tip: lastError.friendlyExplanation || resolveSqlErrorTip(key),
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 2. SQLSTATE 42703 — Colonna inesistente
	if (code === "42703") {
		const missingCol = extractMissingColumnName(msg);
		const stage = detectUndefinedColumnStage(
			missingCol,
			analysis,
			queryMeta,
			lastSql,
		);
		const key: SqlErrorMessageKey =
			stage === "where"
				? "sqlError.42703.undefinedColumnWhere"
				: stage === "having"
					? "sqlError.42703.undefinedColumnHaving"
					: "sqlError.42703.undefinedColumn";

		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: "42703",
			headline: resolveSqlErrorHeadline(key, {
				column: missingCol,
				stageTitle: STAGE_TITLES[stage],
			}),
			tip: resolveSqlErrorTip(key),
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 3. SQLSTATE 42P01 — Tabella inesistente
	if (code === "42P01") {
		const missingTable = extractMissingTableName(msg);
		const stage: PipelineStageId =
			analysis?.hasJoin &&
			missingTable &&
			analysis.fromTable &&
			missingTable.toLowerCase() !== analysis.fromTable.toLowerCase()
				? "join"
				: "from";
		const key: SqlErrorMessageKey = "sqlError.42P01.undefinedTable";

		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: "42P01",
			headline: resolveSqlErrorHeadline(key, {
				table: missingTable,
				stageTitle: STAGE_TITLES[stage],
			}),
			tip: resolveSqlErrorTip(key),
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 4. SQLSTATE 42601 o errore di sintassi dal parser
	if (
		code === "42601" ||
		(code === null && /errore di sintassi|syntax error|parsing/i.test(msg))
	) {
		const stage = detectSyntaxClauseStage(msg);
		const key: SqlErrorMessageKey = "sqlError.42601.syntax";
		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: code ?? "42601",
			headline: resolveSqlErrorHeadline(key),
			tip: resolveSqlErrorTip(key),
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 5. Errori di tipo / funzione incompatibile (42883, 22P02, 42804)
	if (code === "42883" || code === "22P02" || code === "42804") {
		const isAggFunc = /\b(sum|avg|min|max|count)\s*\(/i.test(msg);
		const stage: PipelineStageId = isAggFunc
			? "aggregates"
			: analysis?.hasWhere
				? "where"
				: "select";
		const key: SqlErrorMessageKey = isAggFunc
			? "sqlError.typeMismatch.aggregate"
			: "sqlError.typeMismatch.value";

		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: code,
			headline: resolveSqlErrorHeadline(key, {
				stageTitle: STAGE_TITLES[stage],
			}),
			tip: resolveSqlErrorTip(key),
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 6. Qualunque altro errore PostgreSQL
	const fallbackKey: SqlErrorMessageKey = "sqlError.generic.execution";
	return {
		blockedStage: "syntax",
		stageTitle: code ? `Errore SQLSTATE ${code}` : "Errore SQL",
		sqlState: code,
		headline: resolveSqlErrorHeadline(fallbackKey),
		tip: lastError.friendlyExplanation || resolveSqlErrorTip(fallbackKey),
		rawMessage: msg,
		detail: lastError.detail,
	};
};
