import type { GroupByAnalysis, QueryMetadata } from "../../../services/ast";
import type { DbErrorInfo } from "../../../store/useDbStore";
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

const containsIdentifier = (source: string | null | undefined, ident: string): boolean => {
	if (!source || !ident) return false;
	const escaped = ident.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`(^|[^a-zA-Z0-9_])${escaped}([^a-zA-Z0-9_]|$)`, "i").test(source);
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
			return {
				blockedStage: "where",
				stageTitle: STAGE_TITLES.where,
				sqlState: "42803",
				headline:
					"Blocco allo Step 3 (WHERE): funzione di aggregazione usata prima dei bucket",
				tip:
					lastError.friendlyExplanation ||
					"WHERE filtra una riga alla volta allo Step 3, quando i bucket non esistono ancora. Sposta la condizione con COUNT, SUM o AVG nella clausola HAVING (Step 6).",
				rawMessage: msg,
				detail: lastError.detail,
			};
		}

		const isAggregateInGroupBy =
			/aggregate functions are not allowed in group by/i.test(msg);
		if (isAggregateInGroupBy) {
			return {
				blockedStage: "groupby",
				stageTitle: STAGE_TITLES.groupby,
				sqlState: "42803",
				headline:
					"Blocco allo Step 4 (GROUP BY): non puoi raggruppare per una funzione di aggregazione",
				tip: "GROUP BY accetta solo colonne o espressioni di singola riga per formare i bucket; i calcoli come COUNT o SUM vengono valutati dopo (Step 5).",
				rawMessage: msg,
				detail: lastError.detail,
			};
		}

		return {
			blockedStage: "groupby",
			stageTitle: STAGE_TITLES.groupby,
			sqlState: "42803",
			headline:
				"Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY",
			tip:
				lastError.friendlyExplanation ||
				"Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.",
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 2. SQLSTATE 42703 — Colonna inesistente
	if (code === "42703") {
		const colMatch =
			msg.match(/column\s+(?:"?[\w]+"?\.)?"([^"]+)"\s+does not exist/i) ??
			msg.match(/column\s+([a-zA-Z_][\w.]*)\s+does not exist/i);
		const missingCol = colMatch?.[1] ?? null;
		const stage = detectUndefinedColumnStage(
			missingCol,
			analysis,
			queryMeta,
			lastSql,
		);
		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: "42703",
			headline: missingCol
				? `Colonna "${missingCol}" inesistente (${STAGE_TITLES[stage]})`
				: `Colonna inesistente (${STAGE_TITLES[stage]})`,
			tip:
				stage === "where"
					? "Controlla il nome della colonna usata nella clausola WHERE (oppure ricorda che gli alias definiti nella SELECT non esistono ancora allo Step 3)."
					: stage === "having"
						? "In HAVING usa direttamente l'espressione aggregata (es. COUNT(*) o SUM(importo)), perché gli alias della SELECT nascono solo allo Step 7."
						: "Verifica il nome esatto della colonna o il prefisso tabella (es. v.importo, a.nome) nello schema attivo.",
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 3. SQLSTATE 42P01 — Tabella inesistente
	if (code === "42P01") {
		const tblMatch = msg.match(/relation\s+"([^"]+)"\s+does not exist/i);
		const missingTable = tblMatch?.[1] ?? null;
		const stage: PipelineStageId =
			analysis?.hasJoin &&
			missingTable &&
			analysis.fromTable &&
			missingTable.toLowerCase() !== analysis.fromTable.toLowerCase()
				? "join"
				: "from";
		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: "42P01",
			headline: missingTable
				? `Tabella "${missingTable}" inesistente (${STAGE_TITLES[stage]})`
				: `Tabella non trovata (${STAGE_TITLES[stage]})`,
			tip: "Verifica il nome della tabella in FROM o JOIN (puoi controllare le tabelle presenti nel tab Schema & Vincoli).",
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
		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: code ?? "42601",
			headline: "Errore di sintassi SQL: la query non può essere avviata",
			tip: "PostgreSQL si ferma prima della pipeline se trova virgole mancanti, apici non chiusi o clausole fuori ordine (es. WHERE deve stare prima di GROUP BY, HAVING prima di ORDER BY).",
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
		return {
			blockedStage: stage,
			stageTitle: STAGE_TITLES[stage],
			sqlState: code,
			headline: `Tipo o funzione non compatibile (${STAGE_TITLES[stage]})`,
			tip: isAggFunc
				? "Le funzioni SUM e AVG richiedono una colonna numerica (come importo), non una colonna di testo."
				: "Controlla che i valori confrontati nella condizione abbiano lo stesso tipo della colonna (testo tra apici singoli, numeri senza apici).",
			rawMessage: msg,
			detail: lastError.detail,
		};
	}

	// 6. Qualunque altro errore PostgreSQL
	return {
		blockedStage: "syntax",
		stageTitle: code ? `Errore SQLSTATE ${code}` : "Errore SQL",
		sqlState: code,
		headline: "Esecuzione interrotta da PostgreSQL",
		tip:
			lastError.friendlyExplanation ||
			"Correggi l'errore segnalato qui sotto ed esegui di nuovo la query.",
		rawMessage: msg,
		detail: lastError.detail,
	};
};
