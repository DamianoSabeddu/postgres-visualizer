<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
	Layers,
	Filter,
	ArrowRight,
	ArrowLeftRight,
	CheckCircle2,
	XCircle,
	AlertTriangle,
	Table,
	Sparkles,
	Eye,
	X,
	ArrowUpDown,
	Scissors,
	Calculator,
	Database,
} from "lucide-vue-next";
import {
	serializeGroupKeyTuple,
	type GroupByPipelineSnapshot,
	type TableSnapshot,
} from "../../services/db";
import type {
	GroupByAggregateInfo,
	GroupByAnalysis,
} from "../../services/ast";
import type { DbErrorInfo } from "../../store/useDbStore";

const props = withDefaults(
	defineProps<{
		sourceRows: Record<string, any>[];
		tablesData: Record<string, TableSnapshot>;
		groupByAnalysis?: GroupByAnalysis | null;
		groupByPipelineSnapshot?: GroupByPipelineSnapshot | null;
		queryResult: Record<string, any>[];
		lastError?: DbErrorInfo | null;
		lastSql?: string;
	}>(),
	{
		groupByAnalysis: null,
		groupByPipelineSnapshot: null,
		lastError: null,
		lastSql: "",
	},
);

type PipelineStageId =
	| "from"
	| "join"
	| "where"
	| "groupby"
	| "aggregates"
	| "having"
	| "select"
	| "orderby"
	| "limit";

const focusedStage = ref<PipelineStageId | null>(null);
const showOrderComparison = ref(false);
const hoveredBucketSig = ref<string | null>(null);
const pinnedBucketSig = ref<string | null>(null);

const activeBucketSig = computed(
	() => pinnedBucketSig.value ?? hoveredBucketSig.value,
);

watch(
	() => [props.lastSql, props.groupByAnalysis, props.queryResult],
	() => {
		focusedStage.value = null;
		hoveredBucketSig.value = null;
		pinnedBucketSig.value = null;
	},
);

const toggleFocusStage = (id: PipelineStageId, active: boolean) => {
	if (!active) return;
	focusedStage.value = focusedStage.value === id ? null : id;
};

const togglePinBucket = (sig: string) => {
	pinnedBucketSig.value = pinnedBucketSig.value === sig ? null : sig;
};

// --- RILEVAMENTO ERRORE SQLSTATE 42803 ---
const error42803Info = computed<{
	blockedStage: "where" | "groupby";
	stageTitle: string;
	headline: string;
	tip: string;
} | null>(() => {
	if (!props.lastError || props.lastError.code !== "42803") return null;
	const msg = props.lastError.message || "";
	const isAggregateInWhere =
		/aggregate functions are not allowed in where/i.test(msg) ||
		Boolean(props.groupByAnalysis?.hasAggregateInWhere);

	if (isAggregateInWhere) {
		return {
			blockedStage: "where",
			stageTitle: "Step 3 · WHERE",
			headline:
				"Blocco allo Step 3 (WHERE): funzione di aggregazione usata prima dei bucket",
			tip: "WHERE filtra una riga alla volta allo Step 3, quando i gruppi non esistono ancora. Sposta la condizione con COUNT / SUM / AVG nella clausola HAVING (Step 6).",
		};
	}

	return {
		blockedStage: "groupby",
		stageTitle: "Step 4 · GROUP BY",
		headline:
			"Blocco allo Step 4 (GROUP BY): colonna nella SELECT mancante dal GROUP BY",
		tip: "Ogni colonna che compare nella SELECT fuori da una funzione di aggregazione (COUNT, SUM, AVG, MIN, MAX) deve comparire anche nel GROUP BY per definire i bucket.",
	};
});

// --- RIGHE INTERMEDIE DELLA PIPELINE ---
const preWhereRows = computed<Record<string, any>[]>(() => {
	if (props.groupByPipelineSnapshot) {
		return props.groupByPipelineSnapshot.preWhereRows;
	}
	return props.sourceRows.map((row) => {
		const clean: Record<string, any> = {};
		for (const [k, v] of Object.entries(row)) {
			if (k !== "_ctid") clean[k] = v;
		}
		return clean;
	});
});

const postWhereRows = computed<Record<string, any>[]>(() => {
	if (props.groupByPipelineSnapshot) {
		return props.groupByPipelineSnapshot.postWhereRows;
	}
	return preWhereRows.value;
});

const excludedWhereRows = computed<Record<string, any>[]>(() => {
	return props.groupByPipelineSnapshot?.excludedWhereRows ?? [];
});

const whereStageItems = computed<
	{ row: Record<string, any>; excluded: boolean }[]
>(() => {
	if (!props.groupByPipelineSnapshot) {
		return preWhereRows.value.map((row) => ({ row, excluded: false }));
	}
	const excludedSet = new Set(props.groupByPipelineSnapshot.excludedWhereRows);
	return props.groupByPipelineSnapshot.preWhereRows.map((row) => ({
		row,
		excluded: excludedSet.has(row),
	}));
});

const previewRowColumns = computed<string[]>(() => {
	const sample = preWhereRows.value[0] ?? postWhereRows.value[0];
	if (!sample) return [];
	return Object.keys(sample).filter((k) => k !== "_ctid");
});

// --- RISOLUZIONE VALORI COLONNE & CALCOLO AGGREGAZIONI SICURE ---
const stripQualifier = (col: string): string => {
	const cleaned = col.replace(/"/g, "").trim();
	const dotIdx = cleaned.lastIndexOf(".");
	return dotIdx >= 0 ? cleaned.slice(dotIdx + 1) : cleaned;
};

const readRowValue = (row: Record<string, any>, rawCol: string): any => {
	const clean = rawCol.replace(/"/g, "").trim();
	if (clean in row) return row[clean];
	const bare = stripQualifier(clean);
	if (bare in row) return row[bare];
	const lowerBare = bare.toLowerCase();
	const foundKey = Object.keys(row).find((k) => k.toLowerCase() === lowerBare);
	return foundKey ? row[foundKey] : undefined;
};

const formatDisplayNumber = (value: number): string => {
	if (!Number.isFinite(value)) return "NULL";
	if (Number.isInteger(value)) return String(value);
	return Number(value.toFixed(2)).toString();
};

const formatCellValue = (val: any): string => {
	if (val === null || val === undefined) return "NULL";
	if (typeof val === "number") return formatDisplayNumber(val);
	return String(val);
};

interface ComputedAggregatePill {
	label: string;
	alias?: string;
	valueText: string;
	fn: GroupByAggregateInfo["fn"];
}

const computeAggregateForRows = (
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
			? new Set(nonNull.map((v) => String(v))).size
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

// --- COSTRUZIONE BUCKET GROUP BY + ESITO HAVING DETERMINISTICO ---
interface BucketItem {
	signature: string;
	keyEntries: { col: string; value: any }[];
	title: string;
	rows: Record<string, any>[];
	aggregates: ComputedAggregatePill[];
	havingStatus: "accepted" | "rejected" | "none";
}

const buckets = computed<BucketItem[]>(() => {
	const analysis = props.groupByAnalysis;
	if (!analysis || props.lastError) return [];

	const rows = postWhereRows.value;
	const groupCols = analysis.groupByColumns;
	const snapKeys = props.groupByPipelineSnapshot?.postWhereGroupKeys ?? [];
	const admittedKeys = props.groupByPipelineSnapshot?.admittedHavingKeys ?? null;
	const admittedSet = admittedKeys !== null ? new Set(admittedKeys) : null;

	const map = new Map<
		string,
		{ keyEntries: { col: string; value: any }[]; rows: Record<string, any>[] }
	>();

	if (groupCols.length === 0) {
		// Aggregazione su tutta la tabella (bucket unico)
		map.set("__ALL__", {
			keyEntries: [],
			rows: [...rows],
		});
	} else {
		rows.forEach((row, idx) => {
			const snapKeyObj = snapKeys[idx];
			const keyEntries = groupCols.map((col) => {
				const val =
					snapKeyObj && col in snapKeyObj
						? snapKeyObj[col]
						: readRowValue(row, col);
				return { col, value: val };
			});
			const sig = serializeGroupKeyTuple(keyEntries.map((k) => k.value));
			const existing = map.get(sig);
			if (existing) {
				existing.rows.push(row);
			} else {
				map.set(sig, { keyEntries, rows: [row] });
			}
		});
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

		const computedAggs = analysis.aggregates.map((agg) =>
			computeAggregateForRows(agg, entry.rows),
		);

		let havingStatus: BucketItem["havingStatus"] = "none";
		if (analysis.hasHaving) {
			if (admittedSet !== null) {
				havingStatus = admittedSet.has(sig) ? "accepted" : "rejected";
			} else {
				// Fallback sicuro: verifica presenza del bucket nel queryResult
				const foundInOutput = props.queryResult.some((outRow) => {
					if (entry.keyEntries.length === 0) return true;
					return entry.keyEntries.every((k) => {
						const direct = readRowValue(outRow, k.col);
						if (direct !== undefined) {
							return (
								(direct === null && k.value === null) ||
								String(direct) === String(k.value)
							);
						}
						return Object.values(outRow).some(
							(v) =>
								(v === null && k.value === null) ||
								(v !== null &&
									v !== undefined &&
									String(v) === String(k.value)),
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
			rows: entry.rows,
			aggregates: computedAggs,
			havingStatus,
		});
	}

	return list;
});

const acceptedBucketsCount = computed(() => {
	if (!props.groupByAnalysis?.hasHaving) return buckets.value.length;
	return buckets.value.filter((b) => b.havingStatus === "accepted").length;
});

const rejectedBucketsCount = computed(() => {
	if (!props.groupByAnalysis?.hasHaving) return 0;
	return buckets.value.filter((b) => b.havingStatus === "rejected").length;
});

// --- MATCH BIDIREZIONALE TRA RIGHE RISULTATO FINALE E BUCKET ---
const resultColumns = computed<string[]>(() => {
	const first = props.queryResult[0];
	return first ? Object.keys(first) : [];
});

const resultRowBucketSignatures = computed<(string | null)[]>(() => {
	const analysis = props.groupByAnalysis;
	if (!analysis || buckets.value.length === 0) {
		return props.queryResult.map(() => null);
	}
	if (analysis.groupByColumns.length === 0) {
		return props.queryResult.map(() => "__ALL__");
	}

	return props.queryResult.map((outRow) => {
		// 1. Prova match diretto su colonne non-aliased
		const directVals = analysis.groupByColumns.map((col) =>
			readRowValue(outRow, col),
		);
		if (directVals.every((v) => v !== undefined)) {
			const sig = serializeGroupKeyTuple(directVals);
			if (buckets.value.some((b) => b.signature === sig)) {
				return sig;
			}
		}

		// 2. Fallback agnostico agli alias: cerca bucket con valori chiave presenti nella riga risultato
		const matched = buckets.value.find((bucket) => {
			if (bucket.havingStatus === "rejected") return false;
			return bucket.keyEntries.every((k) => {
				if (k.value === null || k.value === undefined) {
					return Object.values(outRow).some(
						(v) => v === null || v === undefined,
					);
				}
				const targetStr = String(k.value);
				return Object.values(outRow).some(
					(v) => v !== null && v !== undefined && String(v) === targetStr,
				);
			});
		});

		return matched?.signature ?? null;
	});
});

// --- COLONNE COMPATTE PER MINI-RIGHE DENTRO OGNI BUCKET ---
const bucketMiniColumns = computed<string[]>(() => {
	const cols = previewRowColumns.value;
	if (cols.length === 0) return [];
	const priority: string[] = [];
	const pushIfExists = (name: string) => {
		const bare = stripQualifier(name);
		const found = cols.find((c) => c.toLowerCase() === bare.toLowerCase());
		if (found && !priority.includes(found)) priority.push(found);
	};

	const analysis = props.groupByAnalysis;
	if (analysis) {
		for (const agg of analysis.aggregates) {
			if (agg.arg && agg.arg !== "*") pushIfExists(agg.arg);
		}
	}
	for (const nice of [
		"nome",
		"categoria",
		"importo",
		"stato",
		"codice_promo",
		"area",
		"id",
	]) {
		pushIfExists(nice);
	}
	for (const c of cols) {
		if (!priority.includes(c)) priority.push(c);
	}
	return priority.slice(0, 4);
});

// --- NODI BARRA PIPELINE (9 FASI REALI DI ESECUZIONE) ---
interface PipelineNode {
	id: PipelineStageId;
	step: number;
	label: string;
	active: boolean;
	blocked: boolean;
	counter: string;
	writtenRank: number;
}

const pipelineNodes = computed<PipelineNode[]>(() => {
	const a = props.groupByAnalysis;
	const is42803 = error42803Info.value;
	const hasValidResult = Boolean(a && !props.lastError);

	const fromCount = preWhereRows.value.length;
	const postWhereCount = postWhereRows.value.length;
	const excludedCount = excludedWhereRows.value.length;
	const bucketCount = buckets.value.length;
	const acceptedCount = acceptedBucketsCount.value;
	const rejectedCount = rejectedBucketsCount.value;
	const finalCount = props.queryResult.length;

	return [
		{
			id: "from",
			step: 1,
			label: "FROM",
			active: Boolean(a?.fromTable),
			blocked: false,
			counter: hasValidResult ? `${fromCount} righe` : a?.fromTable || "—",
			writtenRank: 2,
		},
		{
			id: "join",
			step: 2,
			label: "JOIN",
			active: Boolean(a?.hasJoin),
			blocked: false,
			counter: a?.hasJoin
				? hasValidResult
					? `${fromCount} unite`
					: a.joinSummary || "attiva"
				: "—",
			writtenRank: 3,
		},
		{
			id: "where",
			step: 3,
			label: "WHERE",
			active: Boolean(a?.hasWhere) || is42803?.blockedStage === "where",
			blocked: is42803?.blockedStage === "where",
			counter:
				is42803?.blockedStage === "where"
					? "BLOCCO 42803"
					: a?.hasWhere && hasValidResult
						? excludedCount > 0
							? `${postWhereCount} ok (-${excludedCount})`
							: `${postWhereCount} ok`
						: "—",
			writtenRank: 4,
		},
		{
			id: "groupby",
			step: 4,
			label: "GROUP BY",
			active:
				Boolean(a && (a.groupByColumns.length > 0 || a.aggregates.length > 0)) ||
				is42803?.blockedStage === "groupby",
			blocked: is42803?.blockedStage === "groupby",
			counter:
				is42803?.blockedStage === "groupby"
					? "BLOCCO 42803"
					: hasValidResult
						? a?.groupByColumns.length
							? `${bucketCount} bucket`
							: "1 bucket"
						: "—",
			writtenRank: 5,
		},
		{
			id: "aggregates",
			step: 5,
			label: "Aggregazioni",
			active: Boolean(a && a.aggregates.length > 0),
			blocked: false,
			counter: a?.aggregates.length ? `${a.aggregates.length} funz.` : "—",
			writtenRank: 1,
		},
		{
			id: "having",
			step: 6,
			label: "HAVING",
			active: Boolean(a?.hasHaving),
			blocked: false,
			counter:
				a?.hasHaving && hasValidResult
					? rejectedCount > 0
						? `${acceptedCount} ok (-${rejectedCount})`
						: `${acceptedCount} ok`
					: "—",
			writtenRank: 6,
		},
		{
			id: "select",
			step: 7,
			label: "SELECT",
			active: Boolean(a),
			blocked: false,
			counter: hasValidResult ? `${finalCount} righe` : "—",
			writtenRank: 1,
		},
		{
			id: "orderby",
			step: 8,
			label: "ORDER BY",
			active: Boolean(a?.hasOrderBy),
			blocked: false,
			counter: a?.hasOrderBy ? "Ordinato" : "—",
			writtenRank: 7,
		},
		{
			id: "limit",
			step: 9,
			label: "LIMIT",
			active: Boolean(a?.hasLimit),
			blocked: false,
			counter: a?.hasLimit ? `Max ${finalCount}` : "—",
			writtenRank: 8,
		},
	];
});

const orderComparisonRows = [
	{ written: 1, clause: "SELECT", exec: 7, role: "Sceglie colonne e assegna alias" },
	{ written: 2, clause: "FROM", exec: 1, role: "Apre la tabella sorgente" },
	{ written: 3, clause: "JOIN", exec: 2, role: "Abbina le righe tra tabelle" },
	{ written: 4, clause: "WHERE", exec: 3, role: "Filtra righe singole (prima dei bucket)" },
	{ written: 5, clause: "GROUP BY", exec: 4, role: "Smista le righe nei bucket (+ Step 5 Aggregazioni)" },
	{ written: 6, clause: "HAVING", exec: 6, role: "Filtra bucket interi dopo SUM/COUNT" },
	{ written: 7, clause: "ORDER BY", exec: 8, role: "Ordina il risultato (vede gli alias SELECT)" },
	{ written: 8, clause: "LIMIT / OFFSET", exec: 9, role: "Taglia il numero finale di righe" },
];

const isSectionVisible = (stages: PipelineStageId[]): boolean => {
	if (!focusedStage.value) return true;
	return stages.includes(focusedStage.value);
};

const isSectionHighlighted = (stages: PipelineStageId[]): boolean => {
	return Boolean(focusedStage.value && stages.includes(focusedStage.value));
};

const getAggregatePillClass = (fn: GroupByAggregateInfo["fn"]) => {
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
</script>

<template>
	<div
		class="flex-1 flex flex-col overflow-y-auto p-4 md:p-5 gap-4 bg-gray-50 dark:bg-gray-950"
	>
		<!-- 1. BARRA INTERATTIVA DELLA PIPELINE DI ESECUZIONE (9 FASI REALI) -->
		<div
			class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
		>
			<div
				class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
			>
				<div class="flex items-center gap-2">
					<Layers :size="15" class="text-emerald-500 shrink-0" />
					<h3
						class="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
					>
						Ordine Reale di Esecuzione PostgreSQL
					</h3>
					<span
						v-if="groupByAnalysis?.joinSummary"
						class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
					>
						{{ groupByAnalysis.joinSummary }}
					</span>
				</div>

				<div class="flex items-center gap-2">
					<button
						v-if="focusedStage"
						@click="focusedStage = null"
						class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900 transition-colors cursor-pointer"
					>
						<Eye :size="12" />
						<span>Tutte le fasi</span>
					</button>

					<button
						@click="showOrderComparison = !showOrderComparison"
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer"
						:class="
							showOrderComparison
								? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
								: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
						"
					>
						<ArrowLeftRight :size="12" />
						<span>Ordine scrittura vs esecuzione</span>
					</button>
				</div>
			</div>

			<!-- Nodi 1..9 -->
			<div class="p-3 overflow-x-auto">
				<div class="flex items-center gap-1.5 min-w-max">
					<template v-for="(node, idx) in pipelineNodes" :key="node.id">
						<button
							type="button"
							@click="toggleFocusStage(node.id, node.active)"
							:disabled="!node.active"
							:title="
								node.active
									? `Clicca per attivare il focus su Step ${node.step} (${node.label})`
									: `Clausola ${node.label} non usata in questa query`
							"
							class="group relative flex flex-col items-start px-2.5 py-1.5 rounded-lg border text-left transition-all"
							:class="[
								node.blocked
									? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 ring-2 ring-red-400/40 cursor-pointer'
									: focusedStage === node.id
										? 'bg-emerald-600 border-emerald-600 text-white shadow-sm cursor-pointer scale-[1.02]'
										: node.active
											? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-gray-800 dark:text-gray-100 hover:border-emerald-400 dark:hover:border-emerald-600 cursor-pointer'
											: 'bg-gray-50/60 dark:bg-gray-900/50 border-gray-200/70 dark:border-gray-800 text-gray-400 dark:text-gray-600 opacity-50 cursor-default',
							]"
						>
							<div class="flex items-center gap-1.5">
								<span
									class="inline-flex items-center justify-center w-4 h-4 rounded-full font-mono text-[10px] font-bold"
									:class="
										node.blocked
											? 'bg-red-600 text-white'
											: focusedStage === node.id
												? 'bg-white text-emerald-700'
												: node.active
													? 'bg-emerald-600 text-white'
													: 'bg-gray-200 dark:bg-gray-800 text-gray-500'
									"
								>
									{{ node.step }}
								</span>
								<span class="font-mono text-[11px] font-bold whitespace-nowrap">
									{{ node.label }}
								</span>
							</div>
							<span
								class="mt-0.5 font-mono text-[10px] whitespace-nowrap"
								:class="
									node.blocked
										? 'text-red-600 dark:text-red-300 font-bold'
										: focusedStage === node.id
											? 'text-emerald-100'
											: node.active
												? 'text-emerald-700 dark:text-emerald-400 font-semibold'
												: 'text-gray-400 dark:text-gray-600'
								"
							>
								{{ node.counter }}
							</span>
						</button>

						<ArrowRight
							v-if="idx < pipelineNodes.length - 1"
							:size="12"
							class="shrink-0"
							:class="
								node.active
									? 'text-emerald-400 dark:text-emerald-600'
									: 'text-gray-300 dark:text-gray-700'
							"
						/>
					</template>
				</div>
				<p
					v-if="groupByAnalysis && !lastError"
					class="mt-2 text-[11px] text-gray-500 dark:text-gray-400"
				>
					Clicca una fase attiva nella barra per metterla in evidenza (Spotlight) qui sotto.
				</p>
			</div>

			<!-- Confronto Rapido: Ordine di Scrittura vs Ordine di Esecuzione -->
			<div
				v-if="showOrderComparison"
				class="px-4 py-3 border-t border-amber-200/70 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2"
			>
				<div class="flex items-center justify-between gap-2">
					<p
						class="text-xs font-semibold text-amber-800 dark:text-amber-200"
					>
						Confronto rapido: scrivi <code class="font-mono">SELECT</code> per 1ª, ma PostgreSQL la esegue per 7ª!
					</p>
					<button
						@click="showOrderComparison = false"
						class="text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200 cursor-pointer"
						title="Chiudi confronto"
					>
						<X :size="14" />
					</button>
				</div>

				<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
					<div
						v-for="item in orderComparisonRows"
						:key="item.clause"
						class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-amber-200/60 dark:border-amber-800/40 text-[11px]"
					>
						<div class="flex items-center gap-2 min-w-0">
							<span
								class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px] text-gray-500 dark:text-gray-400 shrink-0"
							>
								Scritta #{{ item.written }}
							</span>
							<span
								class="font-mono font-bold text-gray-800 dark:text-gray-100 shrink-0"
							>
								{{ item.clause }}
							</span>
							<span
								class="text-gray-500 dark:text-gray-400 truncate text-[10px]"
							>
								{{ item.role }}
							</span>
						</div>
						<span
							class="px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0"
							:class="
								item.exec === 7
									? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
									: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
							"
						>
							Step {{ item.exec }}
						</span>
					</div>
				</div>
			</div>
		</div>

		<!-- 2. CALLOUT VISIVO SPECIFICO PER ERRORE SQLSTATE 42803 -->
		<div
			v-if="error42803Info && lastError"
			class="shrink-0 rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-4 space-y-2.5 shadow-xs"
		>
			<div class="flex items-center justify-between gap-2 flex-wrap">
				<div class="flex items-center gap-2">
					<AlertTriangle
						:size="17"
						class="text-red-600 dark:text-red-400 shrink-0"
					/>
					<h4 class="text-xs font-bold text-red-800 dark:text-red-200">
						{{ error42803Info.headline }}
					</h4>
				</div>
				<div class="flex items-center gap-1.5">
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
					>
						{{ error42803Info.stageTitle }}
					</span>
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700"
					>
						SQLSTATE 42803
					</span>
				</div>
			</div>

			<p
				class="text-xs text-red-900 dark:text-red-100 leading-relaxed"
			>
				{{ lastError.friendlyExplanation || error42803Info.tip }}
			</p>

			<div
				class="px-3 py-2 rounded-lg bg-white/80 dark:bg-gray-950/60 border border-red-200 dark:border-red-900/60 font-mono text-[11px] text-red-700 dark:text-red-300"
			>
				{{ lastError.message }}
			</div>
		</div>

		<!-- 3. SLOT HINT / ERRORI GENERICI -->
		<div v-if="!error42803Info" class="shrink-0">
			<slot name="hint" />
		</div>

		<!-- 4. STATO QUANDO LA QUERY NON HA GROUP BY / AGGREGAZIONI -->
		<div
			v-if="!groupByAnalysis && !lastError"
			class="shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 text-center space-y-2.5"
		>
			<div
				class="w-10 h-10 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
			>
				<Sparkles :size="18" />
			</div>
			<h4 class="text-sm font-bold text-gray-800 dark:text-gray-100">
				Aggiungi <code class="font-mono">GROUP BY</code> o una funzione di aggregazione per vedere i bucket
			</h4>
			<p class="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
				Questa query è una semplice lettura riga per riga ({{ queryResult.length }} righe restituite).
				Prova a raggruppare con <code class="font-mono text-emerald-600 dark:text-emerald-400">GROUP BY categoria</code>
				o a calcolare <code class="font-mono text-emerald-600 dark:text-emerald-400">COUNT(*)</code> /
				<code class="font-mono text-emerald-600 dark:text-emerald-400">SUM(importo)</code>.
			</p>
		</div>

		<!-- 5. CONTENUTO PIPELINE ATTIVA -->
		<template v-if="groupByAnalysis && !lastError">
			<!-- SEZIONE FASI 1-2 (visibile in Spotlight su FROM / JOIN) -->
			<div
				v-if="focusedStage === 'from' || focusedStage === 'join'"
				class="shrink-0 rounded-xl border-2 border-emerald-400 dark:border-emerald-600 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-emerald-50/70 dark:bg-emerald-950/35 flex items-center justify-between gap-2 flex-wrap"
				>
					<div class="flex items-center gap-2">
						<Database :size="14" class="text-emerald-600 dark:text-emerald-400" />
						<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
							{{
								focusedStage === "join"
									? `Step 2 · Risultato JOIN (${groupByAnalysis.joinSummary})`
									: `Step 1 · Tabella sorgente (${groupByAnalysis.fromTable})`
							}}
						</span>
					</div>
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						{{ preWhereRows.length }} righe in ingresso
					</span>
				</div>
				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-[11px]"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950/60"
							>
								<th
									v-for="col in previewRowColumns"
									:key="col"
									class="px-3 py-1.5 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(row, rIdx) in preWhereRows"
								:key="rIdx"
								class="text-gray-700 dark:text-gray-300"
							>
								<td
									v-for="col in previewRowColumns"
									:key="col"
									class="px-3 py-1.5 whitespace-nowrap"
								>
									<span
										v-if="row[col] === null || row[col] === undefined"
										class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
									>
										NULL
									</span>
									<span v-else>{{ formatCellValue(row[col]) }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			<!-- SEZIONE FASE 3: WHERE (FILTRO RIGHE SINGOLE) -->
			<div
				v-if="groupByAnalysis.hasWhere && isSectionVisible(['where'])"
				class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden transition-all"
				:class="
					isSectionHighlighted(['where'])
						? 'border-2 border-emerald-400 dark:border-emerald-600'
						: 'border-gray-200 dark:border-gray-800'
				"
			>
				<div
					class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-2 flex-wrap"
				>
					<div class="flex items-center gap-2 flex-wrap">
						<Filter :size="14" class="text-amber-600 dark:text-amber-400 shrink-0" />
						<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
							Step 3 · <code class="font-mono">WHERE</code> — Filtro Righe Singole (prima dei bucket)
						</span>
						<span
							v-if="groupByAnalysis.whereSummary"
							class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60"
						>
							{{ groupByAnalysis.whereSummary }}
						</span>
					</div>

					<div class="flex items-center gap-1.5 font-mono text-[10px]">
						<span
							class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-semibold"
						>
							{{ postWhereRows.length }} entrano nei bucket
						</span>
						<span
							v-if="excludedWhereRows.length > 0"
							class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
						>
							{{ excludedWhereRows.length }} scartate subito
						</span>
					</div>
				</div>

				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-[11px]"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
							>
								<th
									class="px-3 py-1.5 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									Esito WHERE
								</th>
								<th
									v-for="col in previewRowColumns"
									:key="col"
									class="px-3 py-1.5 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(item, idx) in whereStageItems"
								:key="idx"
								:class="
									item.excluded
										? 'bg-red-50/60 dark:bg-red-950/30 text-red-600/80 dark:text-red-400/80 line-through opacity-70'
										: 'text-gray-800 dark:text-gray-200'
								"
							>
								<td class="px-3 py-1.5 whitespace-nowrap no-underline">
									<span
										v-if="item.excluded"
										class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 no-underline"
									>
										<XCircle :size="11" />
										Scartata
									</span>
									<span
										v-else
										class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
									>
										<CheckCircle2 :size="11" />
										Passa
									</span>
								</td>
								<td
									v-for="col in previewRowColumns"
									:key="col"
									class="px-3 py-1.5 whitespace-nowrap"
								>
									<span
										v-if="
											item.row[col] === null ||
											item.row[col] === undefined
										"
										class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
									>
										NULL
									</span>
									<span v-else>{{ formatCellValue(item.row[col]) }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			<!-- SEZIONE FASI 4-6: GRIGLIA BUCKET GROUP BY + AGGREGAZIONI + HAVING -->
			<div
				v-if="isSectionVisible(['groupby', 'aggregates', 'having'])"
				class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden transition-all"
				:class="
					isSectionHighlighted(['groupby', 'aggregates', 'having'])
						? 'border-2 border-emerald-400 dark:border-emerald-600'
						: 'border-gray-200 dark:border-gray-800'
				"
			>
				<div
					class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between gap-2 flex-wrap"
				>
					<div class="flex items-center gap-2 flex-wrap">
						<Calculator :size="14" class="text-emerald-600 dark:text-emerald-400 shrink-0" />
						<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
							Step 4–6 · Bucket
							<code class="font-mono">{{
								groupByAnalysis.groupByColumns.length > 0
									? `GROUP BY ${groupByAnalysis.groupByColumns.join(", ")}`
									: "Tutta la tabella"
							}}</code>
						</span>
						<span
							v-if="groupByAnalysis.hasHaving && groupByAnalysis.havingSummary"
							class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800/60"
						>
							HAVING {{ groupByAnalysis.havingSummary }}
						</span>
					</div>

					<div class="flex items-center gap-1.5 font-mono text-[10px]">
						<span
							class="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-semibold"
						>
							{{ buckets.length }} bucket formati
						</span>
						<span
							v-if="groupByAnalysis.hasHaving && rejectedBucketsCount > 0"
							class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
						>
							{{ rejectedBucketsCount }} scartati da HAVING
						</span>
					</div>
				</div>

				<div class="p-4 space-y-3">
					<p
						v-if="buckets.length === 0"
						class="text-xs text-gray-500 dark:text-gray-400 text-center py-4"
					>
						Nessuna riga è sopravvissuta a <code class="font-mono">WHERE</code>: nessun bucket creato.
					</p>

					<div
						v-else
						class="grid grid-cols-1 md:grid-cols-2 gap-3"
					>
						<div
							v-for="bucket in buckets"
							:key="bucket.signature"
							@mouseenter="hoveredBucketSig = bucket.signature"
							@mouseleave="hoveredBucketSig = null"
							@click="togglePinBucket(bucket.signature)"
							class="rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-all cursor-pointer"
							:class="[
								bucket.havingStatus === 'rejected'
									? 'border-dashed border-2 border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20 opacity-65 hover:opacity-90'
									: activeBucketSig === bucket.signature
										? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/35 ring-2 ring-emerald-500/30 shadow-sm'
										: activeBucketSig && activeBucketSig !== bucket.signature
											? 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 opacity-55'
											: 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/50 hover:border-emerald-400 dark:hover:border-emerald-600',
							]"
						>
							<!-- Intestazione Bucket -->
							<div class="flex items-start justify-between gap-2 flex-wrap">
								<div class="space-y-0.5 min-w-0">
									<div
										class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 break-words"
									>
										{{ bucket.title }}
									</div>
									<div
										class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
									>
										{{ bucket.rows.length }}
										{{ bucket.rows.length === 1 ? "riga nel bucket" : "righe nel bucket" }}
									</div>
								</div>

								<span
									v-if="bucket.havingStatus === 'accepted'"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0"
								>
									<CheckCircle2 :size="11" />
									Ammesso
								</span>
								<span
									v-else-if="bucket.havingStatus === 'rejected'"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 shrink-0"
								>
									<XCircle :size="11" />
									Scartato da HAVING
								</span>
							</div>

							<!-- Mini-righe raggruppate nel bucket -->
							<div
								class="rounded-lg border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-x-auto"
							>
								<table
									class="w-full text-left border-collapse font-mono text-[10px]"
								>
									<thead>
										<tr
											class="border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
										>
											<th
												v-for="col in bucketMiniColumns"
												:key="col"
												class="px-2 py-1 text-[9px] font-semibold text-gray-400 dark:text-gray-500 whitespace-nowrap"
											>
												{{ col }}
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/60"
									>
										<tr
											v-for="(row, rIdx) in bucket.rows"
											:key="rIdx"
											class="text-gray-700 dark:text-gray-300"
										>
											<td
												v-for="col in bucketMiniColumns"
												:key="col"
												class="px-2 py-1 whitespace-nowrap"
											>
												<span
													v-if="
														row[col] === null ||
														row[col] === undefined
													"
													class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
												>
													NULL
												</span>
												<span v-else>{{ formatCellValue(row[col]) }}</span>
											</td>
										</tr>
									</tbody>
								</table>
							</div>

							<!-- Pill Funzioni Aggregate calcolate sul bucket (Step 5) -->
							<div
								v-if="bucket.aggregates.length > 0"
								class="flex flex-wrap gap-1.5 pt-1 border-t border-gray-200/70 dark:border-gray-800/70"
							>
								<span
									v-for="(pill, pIdx) in bucket.aggregates"
									:key="pIdx"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold"
									:class="getAggregatePillClass(pill.fn)"
								>
									<span class="opacity-80">{{ pill.label }}</span>
									<span class="opacity-60">=</span>
									<span class="font-bold">{{ pill.valueText }}</span>
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>

			<!-- SEZIONE FASI 7-9: RISULTATO FINALE (SELECT / ORDER BY / LIMIT) -->
			<div
				v-if="isSectionVisible(['select', 'orderby', 'limit'])"
				class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden transition-all"
				:class="
					isSectionHighlighted(['select', 'orderby', 'limit'])
						? 'border-2 border-emerald-400 dark:border-emerald-600'
						: 'border-gray-200 dark:border-gray-800'
				"
			>
				<div
					class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900 flex items-center justify-between gap-2 flex-wrap"
				>
					<div class="flex items-center gap-2 flex-wrap">
						<Table :size="14" class="text-emerald-500 shrink-0" />
						<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
							Step 7–9 · Risultato Finale (<code class="font-mono">SELECT</code>)
						</span>
						<span
							v-if="groupByAnalysis.hasDistinct"
							class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
						>
							DISTINCT
						</span>
						<span
							v-if="groupByAnalysis.hasOrderBy"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300"
						>
							<ArrowUpDown :size="10" />
							Ordinato
						</span>
						<span
							v-if="groupByAnalysis.hasLimit"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
						>
							<Scissors :size="10" />
							Limitato
						</span>
					</div>

					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						{{ queryResult.length }}
						{{ queryResult.length === 1 ? "riga finale" : "righe finali" }}
					</span>
				</div>

				<div v-if="queryResult.length === 0" class="p-4 text-center text-xs text-gray-500 dark:text-gray-400">
					Nessun bucket ha superato i filtri: risultato vuoto (0 righe).
				</div>

				<div v-else class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
							>
								<th
									v-for="col in resultColumns"
									:key="col"
									class="px-3.5 py-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(row, rIdx) in queryResult"
								:key="rIdx"
								@mouseenter="
									hoveredBucketSig =
										resultRowBucketSignatures[rIdx] ?? null
								"
								@mouseleave="hoveredBucketSig = null"
								@click="
									resultRowBucketSignatures[rIdx] &&
										togglePinBucket(
											resultRowBucketSignatures[rIdx]!,
										)
								"
								class="transition-colors cursor-pointer"
								:class="
									activeBucketSig &&
									resultRowBucketSignatures[rIdx] ===
										activeBucketSig
										? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 font-semibold'
										: activeBucketSig
											? 'opacity-45 text-gray-600 dark:text-gray-400'
											: 'text-gray-800 dark:text-gray-200 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/25'
								"
							>
								<td
									v-for="col in resultColumns"
									:key="col"
									class="px-3.5 py-2 whitespace-nowrap"
								>
									<span
										v-if="
											row[col] === null ||
											row[col] === undefined
										"
										class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
									>
										NULL
									</span>
									<span v-else>{{ formatCellValue(row[col]) }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</template>
	</div>
</template>
