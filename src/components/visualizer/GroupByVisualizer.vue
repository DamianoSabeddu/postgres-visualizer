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
	Sparkles,
	X,
	Calculator,
	Play,
	Pause,
	ChevronLeft,
	ChevronRight,
	RotateCcw,
	LayoutGrid,
	Table,
	ArrowUpRight,
} from "lucide-vue-next";
import type {
	GroupByPipelineSnapshot,
	TableSnapshot,
} from "../../services/db";
import type { GroupByAnalysis, QueryMetadata } from "../../services/ast";
import type { DbErrorInfo } from "../../store/useDbStore";
import { useReducedMotion } from "../../composables/useReducedMotion";
import GroupByResultCard from "./groupby/GroupByResultCard.vue";
import GroupByStepPlayer from "./groupby/GroupByStepPlayer.vue";
import { mapGroupByPipelineError } from "./groupby/errorMapper";
import {
	ORDER_COMPARISON_ROWS,
	buildAstClauseChips,
	buildBuckets,
	buildLabeledPipelineRows,
	buildPipelineNodes,
	computeSelectedLineage,
	formatCellValue,
	getAggregatePillClass,
	mapStageToPlayerPhase,
	matchResultRowsToBuckets,
	pickBucketMiniColumns,
} from "./groupby/pipelineModel";
import type { PipelineStageId, PlayerPhaseId } from "./groupby/types";

const props = withDefaults(
	defineProps<{
		sourceRows: Record<string, any>[];
		tablesData: Record<string, TableSnapshot>;
		groupByAnalysis?: GroupByAnalysis | null;
		groupByPipelineSnapshot?: GroupByPipelineSnapshot | null;
		queryMeta?: QueryMetadata | null;
		queryResult: Record<string, any>[];
		lastError?: DbErrorInfo | null;
		lastSql?: string;
		isQueryDirty?: boolean;
		executionId?: number;
	}>(),
	{
		groupByAnalysis: null,
		groupByPipelineSnapshot: null,
		queryMeta: null,
		lastError: null,
		lastSql: "",
		isQueryDirty: false,
		executionId: 0,
	},
);

const emit = defineEmits<{
	(e: "switch-panel", panel: "data" | "schema"): void;
}>();

const { prefersReducedMotion } = useReducedMotion();

const showOrderComparison = ref(false);
const hoveredBucketSig = ref<string | null>(null);
const selectedBucketSig = ref<string | null>(null);

// Stato player animato passo-passo (esplicito su clic "Anima" / "←" "→" / pill di fase)
const isPlayerActive = ref(false);
const isPlaying = ref(false);
const activePhase = ref<PlayerPhaseId>("from");
const stepDirection = ref<"forward" | "back">("forward");
const hasFinishedPlayback = ref(false);

const activeBucketSig = computed(
	() => hoveredBucketSig.value ?? selectedBucketSig.value,
);

// --- CASO A: MAPPATURA ERRORE SQLSTATE / SINTASSI -> FASE PIPELINE ---
const pipelineError = computed(() =>
	mapGroupByPipelineError(
		props.lastError,
		props.groupByAnalysis,
		props.queryMeta,
		props.lastSql,
	),
);

// --- CASO C: QUERY VALIDA MA NON MAPPABILE AI BUCKET ---
const isMappableToBuckets = computed(() => {
	if (props.lastError) return false;
	const a = props.groupByAnalysis;
	if (!a) return false;
	if (a.hasJoin && !props.groupByPipelineSnapshot) return false;
	return true;
});

const unmappableReason = computed(() => {
	const meta = props.queryMeta;
	if (!meta) {
		return {
			title: "Esegui una query con GROUP BY o aggregazioni",
			body: "Scrivi una query con GROUP BY, COUNT, SUM, AVG, MIN o MAX e premi Esegui Query per esplorare la pipeline.",
			targetPanel: "data" as const,
			targetLabel: "Apri Dati & Diff",
		};
	}
	if (meta.operationCategory === "ddl") {
		return {
			title: "Istruzione di struttura (DDL) eseguita",
			body: "Questa istruzione modifica lo schema delle tabelle e non genera bucket di aggregazione. Ispeziona il risultato nel tab Schema & Vincoli.",
			targetPanel: "schema" as const,
			targetLabel: "Apri Schema & Vincoli",
		};
	}
	if (meta.operationCategory === "dml") {
		return {
			title: "Operazione sui dati (DML) eseguita",
			body: "INSERT, UPDATE e DELETE modificano le righe della tabella senza costruire bucket GROUP BY. Puoi vedere le differenze riga per riga in Dati & Diff.",
			targetPanel: "data" as const,
			targetLabel: "Apri Dati & Diff",
		};
	}
	if (
		meta.statementType === "with" ||
		meta.statementType === "union" ||
		(props.groupByAnalysis?.hasJoin && !props.groupByPipelineSnapshot)
	) {
		return {
			title: "Query complessa non rappresentabile a bucket",
			body: "Le query con CTE (WITH), UNION o subquery complesse vengono comunque eseguite davvero da PostgreSQL: qui sotto vedi il risultato reale restituito da PGlite.",
			targetPanel: "data" as const,
			targetLabel: "Apri in Dati & Diff",
		};
	}
	return {
		title: "Query di lettura riga per riga (senza GROUP BY)",
		body: `Questa SELECT non contiene GROUP BY né funzioni di aggregazione (${props.queryResult.length} righe restituite). Aggiungi GROUP BY categoria oppure COUNT(*) / SUM(importo) per attivare i bucket.`,
		targetPanel: "data" as const,
		targetLabel: "Apri in Dati & Diff",
	};
});

// --- DATI REALI DELLA PIPELINE (100% DA PGLITE + AST) ---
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

const labeledRows = computed(() =>
	buildLabeledPipelineRows(
		preWhereRows.value,
		props.groupByPipelineSnapshot,
		props.groupByAnalysis,
	),
);

const previewRowColumns = computed<string[]>(() => {
	const sample =
		labeledRows.value.allRows[0]?.row ??
		labeledRows.value.passedRows[0]?.row;
	if (!sample) return [];
	return Object.keys(sample).filter((k) => k !== "_ctid");
});

const bucketMiniColumns = computed(() =>
	pickBucketMiniColumns(previewRowColumns.value, props.groupByAnalysis),
);

const buckets = computed(() =>
	buildBuckets({
		analysis: props.groupByAnalysis,
		labeledRows: labeledRows.value,
		snapshot: props.groupByPipelineSnapshot,
		queryResult: props.queryResult,
		hasError: Boolean(props.lastError),
	}),
);

const acceptedBucketsCount = computed(() => {
	if (!props.groupByAnalysis?.hasHaving) return buckets.value.length;
	return buckets.value.filter((b) => b.havingStatus === "accepted").length;
});

const rejectedBucketsCount = computed(() => {
	if (!props.groupByAnalysis?.hasHaving) return 0;
	return buckets.value.filter((b) => b.havingStatus === "rejected").length;
});

const resultColumns = computed<string[]>(() => {
	const first = props.queryResult[0];
	return first ? Object.keys(first) : [];
});

const resultRowBucketSignatures = computed(() =>
	matchResultRowsToBuckets(
		props.queryResult,
		props.groupByAnalysis,
		buckets.value,
	),
);

const havingRejectedBuckets = computed(() =>
	buckets.value
		.filter((b) => b.havingStatus === "rejected")
		.map((b) => ({
			signature: b.signature,
			shortLabel: b.shortLabel,
			title: b.title,
			rowCount: b.rows.length,
		})),
);

const selectedLineage = computed(() =>
	computeSelectedLineage(selectedBucketSig.value, buckets.value),
);

// --- FASI REALI ATTIVE DEL PLAYER ---
const activePlayerPhases = computed<PlayerPhaseId[]>(() => {
	const a = props.groupByAnalysis;
	if (!a || !isMappableToBuckets.value) return [];
	const phases: PlayerPhaseId[] = ["from"];
	if (a.hasWhere) phases.push("where");
	phases.push("groupby");
	if (a.aggregates.length > 0) phases.push("aggregates");
	if (a.hasHaving) phases.push("having");
	phases.push("result");
	return phases;
});

const activePhaseIndex = computed(() =>
	activePlayerPhases.value.indexOf(activePhase.value),
);

const canStepPrev = computed(
	() =>
		isMappableToBuckets.value &&
		activePlayerPhases.value.length > 0 &&
		(!isPlayerActive.value || activePhaseIndex.value > 0),
);

const canStepNext = computed(
	() =>
		isMappableToBuckets.value &&
		activePlayerPhases.value.length > 0 &&
		(!isPlayerActive.value ||
			activePhaseIndex.value < activePlayerPhases.value.length - 1),
);

// --- NODI BARRA PIPELINE & CHIP CLAUSOLE SQL AST ---
const pipelineNodes = computed(() =>
	buildPipelineNodes({
		analysis: props.groupByAnalysis,
		pipelineError: pipelineError.value,
		hasValidResult: isMappableToBuckets.value,
		fromCount: labeledRows.value.allRows.length,
		postWhereCount: labeledRows.value.passedRows.length,
		excludedWhereCount: labeledRows.value.excludedRows.length,
		bucketCount: buckets.value.length,
		acceptedBucketsCount: acceptedBucketsCount.value,
		rejectedBucketsCount: rejectedBucketsCount.value,
		finalCount: props.queryResult.length,
	}),
);

const astClauseChips = computed(() =>
	buildAstClauseChips({
		analysis: props.groupByAnalysis,
		queryMeta: props.queryMeta,
		resultColumns: resultColumns.value,
		lastSql: props.lastSql,
	}),
);

const isNodeHighlighted = (stageId: PipelineStageId): boolean => {
	if (!isPlayerActive.value) return false;
	return mapStageToPlayerPhase(stageId) === activePhase.value;
};

// --- RESET IMMEDIATO SU NUOVA ESECUZIONE / ERRORE / CAMBIO SFIDA ---
const selectDefaultResultBucket = () => {
	const firstMatch = resultRowBucketSignatures.value.find(
		(sig): sig is string => Boolean(sig),
	);
	selectedBucketSig.value = firstMatch ?? null;
};

watch(
	() => [props.executionId, props.lastSql, props.lastError],
	() => {
		isPlaying.value = false;
		isPlayerActive.value = false;
		hasFinishedPlayback.value = false;
		stepDirection.value = "forward";
		activePhase.value = activePlayerPhases.value[0] ?? "from";
		hoveredBucketSig.value = null;
		selectDefaultResultBucket();
	},
);

watch(
	resultRowBucketSignatures,
	(sigs) => {
		if (
			selectedBucketSig.value &&
			buckets.value.some((b) => b.signature === selectedBucketSig.value)
		) {
			return;
		}
		const firstMatch = sigs.find((sig): sig is string => Boolean(sig));
		selectedBucketSig.value = firstMatch ?? null;
	},
	{ immediate: true },
);

// --- CONTROLLI PLAYER PASSO-PASSO ---
const togglePlayAnimation = () => {
	if (!isMappableToBuckets.value || activePlayerPhases.value.length === 0) return;

	if (isPlaying.value) {
		isPlaying.value = false;
		return;
	}

	// Se non siamo ancora in modalità player o siamo già alla fine, riparti da Step 1 (FROM)
	if (
		!isPlayerActive.value ||
		hasFinishedPlayback.value ||
		activePhaseIndex.value >= activePlayerPhases.value.length - 1
	) {
		activePhase.value = activePlayerPhases.value[0] ?? "from";
	}
	stepDirection.value = "forward";
	hasFinishedPlayback.value = false;
	isPlayerActive.value = true;
	isPlaying.value = true;
};

const handleStepPrev = () => {
	if (!isMappableToBuckets.value || activePlayerPhases.value.length === 0) return;
	isPlaying.value = false;
	hasFinishedPlayback.value = false;
	stepDirection.value = "back";

	if (!isPlayerActive.value) {
		isPlayerActive.value = true;
		activePhase.value =
			activePlayerPhases.value[
				Math.max(0, activePlayerPhases.value.length - 2)
			] ?? "from";
		return;
	}

	const prevIdx = Math.max(0, activePhaseIndex.value - 1);
	activePhase.value = activePlayerPhases.value[prevIdx] ?? "from";
};

const handleStepNext = () => {
	if (!isMappableToBuckets.value || activePlayerPhases.value.length === 0) return;
	isPlaying.value = false;
	stepDirection.value = "forward";

	if (!isPlayerActive.value) {
		isPlayerActive.value = true;
		activePhase.value = activePlayerPhases.value[0] ?? "from";
		return;
	}

	const nextIdx = Math.min(
		activePlayerPhases.value.length - 1,
		activePhaseIndex.value + 1,
	);
	activePhase.value = activePlayerPhases.value[nextIdx] ?? "result";
	hasFinishedPlayback.value = nextIdx === activePlayerPhases.value.length - 1;
};

const jumpToPipelineStage = (stageId: PipelineStageId, active: boolean) => {
	if (!active || !isMappableToBuckets.value) return;
	const targetPhase = mapStageToPlayerPhase(stageId);
	if (!activePlayerPhases.value.includes(targetPhase)) return;

	// Se clicca la fase già selezionata in pausa, torna alla vista completa
	if (isPlayerActive.value && !isPlaying.value && activePhase.value === targetPhase) {
		exitPlayerMode();
		return;
	}

	const currentIdx = activePhaseIndex.value;
	const targetIdx = activePlayerPhases.value.indexOf(targetPhase);
	isPlaying.value = false;
	stepDirection.value =
		isPlayerActive.value && targetIdx < currentIdx ? "back" : "forward";
	hasFinishedPlayback.value =
		targetIdx === activePlayerPhases.value.length - 1;
	isPlayerActive.value = true;
	activePhase.value = targetPhase;
};

const exitPlayerMode = () => {
	isPlaying.value = false;
	isPlayerActive.value = false;
	hasFinishedPlayback.value = false;
};

const handlePhaseDone = (donePhase: PlayerPhaseId) => {
	if (!isPlaying.value || donePhase !== activePhase.value) return;
	const idx = activePlayerPhases.value.indexOf(donePhase);
	if (idx < 0 || idx >= activePlayerPhases.value.length - 1) {
		isPlaying.value = false;
		hasFinishedPlayback.value = true;
		return;
	}
	stepDirection.value = "forward";
	activePhase.value = activePlayerPhases.value[idx + 1]!;
};

const handleSelectBucket = (sig: string) => {
	selectedBucketSig.value = sig;
};
</script>

<template>
	<div
		class="flex-1 flex flex-col overflow-y-auto p-3.5 md:p-4 gap-3.5 bg-gray-50 dark:bg-gray-950"
	>
		<!-- 1. BARRA PIPELINE COMPATTA (flex-wrap, nessun taglio) + CONTROLLI ANIMAZIONE + CLAUSOLE AST -->
		<div
			class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
		>
			<div
				class="px-3.5 py-2 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
			>
				<div class="flex items-center gap-2 flex-wrap">
					<Layers :size="14" class="text-emerald-500 shrink-0" />
					<h3
						class="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
					>
						Ordine Reale di Esecuzione
					</h3>
					<span
						v-if="groupByAnalysis?.joinSummary"
						class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
					>
						{{ groupByAnalysis.joinSummary }}
					</span>
					<span
						v-if="pipelineError"
						class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700"
					>
						{{ pipelineError.stageTitle }}
					</span>
				</div>

				<!-- Controlli Player + Confronto Ordine -->
				<div class="flex items-center gap-1.5 flex-wrap">
					<template v-if="isMappableToBuckets">
						<button
							type="button"
							@click="togglePlayAnimation"
							class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								isPlaying
									? 'bg-amber-500 hover:bg-amber-600 text-white'
									: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
							"
							:title="
								isPlaying
									? 'Metti in pausa la sequenza'
									: 'Anima passo-passo i dati reali della query'
							"
						>
							<Pause v-if="isPlaying" :size="11" />
							<RotateCcw
								v-else-if="hasFinishedPlayback"
								:size="11"
							/>
							<Play v-else :size="11" class="fill-current" />
							<span>
								{{
									isPlaying
										? "Pausa"
										: hasFinishedPlayback
											? "Rivedi"
											: "Anima"
								}}
							</span>
						</button>

						<div
							class="inline-flex items-center rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 overflow-hidden"
						>
							<button
								type="button"
								@click="handleStepPrev"
								:disabled="!canStepPrev"
								title="Passo precedente"
								class="px-1.5 py-1 text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
							>
								<ChevronLeft :size="13" />
							</button>
							<button
								type="button"
								@click="handleStepNext"
								:disabled="!canStepNext"
								title="Passo successivo"
								class="px-1.5 py-1 border-l border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
							>
								<ChevronRight :size="13" />
							</button>
						</div>

						<button
							v-if="isPlayerActive"
							type="button"
							@click="exitPlayerMode"
							title="Torna alla vista panoramica completa"
							class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
						>
							<LayoutGrid :size="11" />
							<span>Vista completa</span>
						</button>
					</template>

					<button
						type="button"
						@click="showOrderComparison = !showOrderComparison"
						class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer"
						:class="
							showOrderComparison
								? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
								: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
						"
					>
						<ArrowLeftRight :size="11" />
						<span class="hidden sm:inline">Scrittura vs esecuzione</span>
						<span class="sm:hidden">Ordine</span>
					</button>
				</div>
			</div>

			<!-- Nodi 1..9 in flex-wrap compatto (nessun overflow/taglio in split-screen) -->
			<div class="px-3.5 py-2.5 space-y-2">
				<div class="flex flex-wrap items-center gap-1.5">
					<template v-for="(node, idx) in pipelineNodes" :key="node.id">
						<button
							type="button"
							@click="jumpToPipelineStage(node.id, node.active)"
							:disabled="!node.active || Boolean(pipelineError)"
							:title="
								node.blocked
									? `Errore alla fase ${node.label}`
									: node.active
										? `Clicca per saltare a Step ${node.step} (${node.label})`
										: `Clausola ${node.label} non presente in questa query`
							"
							class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left transition-all"
							:class="[
								node.blocked
									? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 ring-2 ring-red-400/40'
									: isNodeHighlighted(node.id)
										? 'bg-emerald-600 border-emerald-600 text-white shadow-xs cursor-pointer'
										: node.active && !pipelineError
											? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-gray-800 dark:text-gray-100 hover:border-emerald-400 dark:hover:border-emerald-600 cursor-pointer'
											: 'bg-gray-50/60 dark:bg-gray-900/50 border-gray-200/70 dark:border-gray-800 text-gray-400 dark:text-gray-600 opacity-50 cursor-default',
							]"
						>
							<span
								class="inline-flex items-center justify-center w-4 h-4 rounded-full font-mono text-[10px] font-bold shrink-0"
								:class="
									node.blocked
										? 'bg-red-600 text-white'
										: isNodeHighlighted(node.id)
											? 'bg-white text-emerald-700'
											: node.active && !pipelineError
												? 'bg-emerald-600 text-white'
												: 'bg-gray-200 dark:bg-gray-800 text-gray-500'
								"
							>
								{{ node.step }}
							</span>
							<span class="font-mono text-[10px] font-bold whitespace-nowrap">
								{{ node.label }}
							</span>
							<span
								v-if="node.active || node.blocked"
								class="font-mono text-[10px] whitespace-nowrap"
								:class="
									node.blocked
										? 'text-red-600 dark:text-red-300 font-bold'
										: isNodeHighlighted(node.id)
											? 'text-emerald-100'
											: 'text-emerald-700 dark:text-emerald-400 font-semibold'
								"
							>
								· {{ node.counter }}
							</span>
						</button>

						<ArrowRight
							v-if="idx < pipelineNodes.length - 1"
							:size="11"
							class="shrink-0 text-gray-300 dark:text-gray-700"
							:class="
								node.active && !pipelineError
									? 'text-emerald-400 dark:text-emerald-600'
									: ''
							"
						/>
					</template>
				</div>

				<!-- Riepilogo compatto clausole SQL AST (ordine scritto + badge ①②③… esecuzione reale) -->
				<div
					v-if="astClauseChips.length > 0"
					class="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center gap-1.5 flex-wrap"
				>
					<span
						class="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mr-0.5 shrink-0"
					>
						Clausole SQL:
					</span>
					<button
						v-for="chip in astClauseChips"
						:key="chip.id"
						type="button"
						:disabled="Boolean(pipelineError)"
						@click="jumpToPipelineStage(chip.stageId, chip.active)"
						class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] transition-all max-w-full"
						:class="[
							pipelineError?.blockedStage === chip.stageId
								? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 font-bold'
								: isNodeHighlighted(chip.stageId)
									? 'bg-emerald-600 border-emerald-600 text-white font-semibold cursor-pointer'
									: 'bg-gray-50 dark:bg-gray-950/70 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:border-emerald-400 dark:hover:border-emerald-600 cursor-pointer',
						]"
						:title="`Clausola ${chip.clause} — eseguita allo Step ${chip.execStep}`"
					>
						<span class="font-bold opacity-90">{{ chip.badge }}</span>
						<span class="font-bold shrink-0">{{ chip.clause }}</span>
						<span class="truncate max-w-[140px] opacity-80">{{
							chip.summary
						}}</span>
					</button>
				</div>
			</div>

			<!-- Confronto Rapido: Ordine di Scrittura vs Ordine di Esecuzione -->
			<div
				v-if="showOrderComparison"
				class="px-4 py-3 border-t border-amber-200/70 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2"
			>
				<div class="flex items-center justify-between gap-2">
					<p class="text-xs font-semibold text-amber-800 dark:text-amber-200">
						Confronto rapido: scrivi <code class="font-mono">SELECT</code> per 1ª, ma PostgreSQL la esegue per 7ª.
					</p>
					<button
						type="button"
						@click="showOrderComparison = false"
						class="text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200 cursor-pointer"
						title="Chiudi confronto"
					>
						<X :size="14" />
					</button>
				</div>

				<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
					<div
						v-for="item in ORDER_COMPARISON_ROWS"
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

		<!-- 2. HINT ESECUZIONE (solo se la query nell'editor è stata modificata dopo l'ultimo run) -->
		<div v-if="!pipelineError && isQueryDirty" class="shrink-0">
			<slot name="hint" />
		</div>

		<!-- 3. CASO A: ERRORE REALE POSTGRESQL / SINTASSI (nessuna animazione di successo) -->
		<div
			v-if="pipelineError"
			class="shrink-0 rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-4 space-y-2.5 shadow-xs"
		>
			<div class="flex items-center justify-between gap-2 flex-wrap">
				<div class="flex items-center gap-2">
					<AlertTriangle
						:size="17"
						class="text-red-600 dark:text-red-400 shrink-0"
					/>
					<h4 class="text-xs font-bold text-red-800 dark:text-red-200">
						{{ pipelineError.headline }}
					</h4>
				</div>
				<div class="flex items-center gap-1.5">
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
					>
						{{ pipelineError.stageTitle }}
					</span>
					<span
						v-if="pipelineError.sqlState"
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700"
					>
						SQLSTATE {{ pipelineError.sqlState }}
					</span>
				</div>
			</div>

			<p class="text-xs text-red-900 dark:text-red-100 leading-relaxed">
				{{ pipelineError.tip }}
			</p>

			<div
				class="px-3 py-2 rounded-lg bg-white/85 dark:bg-gray-950/70 border border-red-200 dark:border-red-900/60 font-mono text-[11px] text-red-700 dark:text-red-300 space-y-1"
			>
				<div>{{ pipelineError.rawMessage }}</div>
				<div v-if="pipelineError.detail" class="opacity-80 text-[10px]">
					{{ pipelineError.detail }}
				</div>
			</div>
		</div>

		<!-- 4. CASO C: QUERY VALIDA NON MAPPABILE AI BUCKET -->
		<template v-else-if="!isMappableToBuckets">
			<div
				class="shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
			>
				<div class="flex items-start gap-3">
					<div
						class="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
					>
						<Sparkles :size="16" />
					</div>
					<div class="space-y-1">
						<h4 class="text-xs font-bold text-gray-800 dark:text-gray-100">
							{{ unmappableReason.title }}
						</h4>
						<p class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
							{{ unmappableReason.body }}
						</p>
					</div>
				</div>

				<button
					type="button"
					@click="emit('switch-panel', unmappableReason.targetPanel)"
					class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shrink-0 cursor-pointer"
				>
					<span>{{ unmappableReason.targetLabel }}</span>
					<ArrowUpRight :size="13" />
				</button>
			</div>

			<!-- Tabella reale restituita da PGlite anche per query non a bucket -->
			<div
				v-if="queryResult.length > 0"
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-4 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 flex items-center justify-between gap-2"
				>
					<span
						class="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-200"
					>
						<Table :size="13" class="text-emerald-500" />
						<span>Risultato reale PGlite</span>
					</span>
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						{{ queryResult.length }}
						{{ queryResult.length === 1 ? "riga" : "righe" }}
					</span>
				</div>
				<div class="overflow-x-auto">
					<table class="w-full text-left border-collapse font-mono text-xs">
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
							>
								<th
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
							<tr
								v-for="(row, rIdx) in queryResult"
								:key="rIdx"
								class="text-gray-800 dark:text-gray-200"
							>
								<td
									v-for="col in resultColumns"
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
		</template>

		<!-- 5. PIPELINE MAPPABILE ATTIVA: RISULTATO PRIMA DI TUTTO + PLAYER / PANORAMICA -->
		<template v-else-if="groupByAnalysis">
			<!-- 5A. RISULTATO QUERY (SELECT) + LINEAGE IMMEDIATO (sempre visibile in cima) -->
			<GroupByResultCard
				:query-result="queryResult"
				:result-columns="resultColumns"
				:result-row-bucket-signatures="resultRowBucketSignatures"
				:analysis="groupByAnalysis"
				:selected-bucket-sig="selectedBucketSig"
				:hovered-bucket-sig="hoveredBucketSig"
				:lineage="selectedLineage"
				:having-rejected-buckets="havingRejectedBuckets"
				:mini-columns="bucketMiniColumns"
				:highlighted="isPlayerActive && activePhase === 'result'"
				@select-bucket="handleSelectBucket"
				@hover-bucket="hoveredBucketSig = $event"
			/>

			<!-- 5B. MODALITÀ PLAYER ANIMATO PASSO-PASSO (FLIP GPU + SCANSIONE WHERE + AGG + HAVING) -->
			<GroupByStepPlayer
				v-if="isPlayerActive"
				:active-phase="activePhase"
				:is-playing="isPlaying"
				:direction="stepDirection"
				:analysis="groupByAnalysis"
				:all-rows="labeledRows.allRows"
				:passed-rows="labeledRows.passedRows"
				:excluded-rows="labeledRows.excludedRows"
				:buckets="buckets"
				:preview-columns="previewRowColumns"
				:mini-columns="bucketMiniColumns"
				:query-result-count="queryResult.length"
				:execution-id="executionId"
				:reduced-motion="prefersReducedMotion"
				:selected-bucket-sig="selectedBucketSig"
				@phase-done="handlePhaseDone"
				@select-bucket="handleSelectBucket"
			/>

			<!-- 5C. VISTA PANORAMICA DEFAULT: BUCKET GROUP BY + DETTAGLIO WHERE -->
			<template v-else>
				<!-- GRIGLIA BUCKET GROUP BY + AGGREGAZIONI + HAVING -->
				<div
					class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
				>
					<div
						class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50 flex items-center justify-between gap-2 flex-wrap"
					>
						<div class="flex items-center gap-2 flex-wrap">
							<Calculator
								:size="14"
								class="text-emerald-600 dark:text-emerald-400 shrink-0"
							/>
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
								{{ buckets.length }} bucket
							</span>
							<span
								v-if="groupByAnalysis.hasHaving && rejectedBucketsCount > 0"
								class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
							>
								{{ rejectedBucketsCount }} esclusi da HAVING
							</span>
						</div>
					</div>

					<div class="p-3.5">
						<p
							v-if="buckets.length === 0"
							class="text-xs text-gray-500 dark:text-gray-400 text-center py-4"
						>
							Nessuna riga è sopravvissuta a
							<code class="font-mono">WHERE</code>: nessun bucket creato.
						</p>

						<div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
							<div
								v-for="bucket in buckets"
								:key="bucket.signature"
								@mouseenter="hoveredBucketSig = bucket.signature"
								@mouseleave="hoveredBucketSig = null"
								@click="handleSelectBucket(bucket.signature)"
								class="rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-all cursor-pointer"
								:class="[
									bucket.havingStatus === 'rejected'
										? activeBucketSig === bucket.signature
											? 'border-dashed border-2 border-red-500 dark:border-red-500 bg-red-50/70 dark:bg-red-950/35 ring-2 ring-red-400/30'
											: 'border-dashed border-2 border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20 opacity-65 hover:opacity-95'
										: activeBucketSig === bucket.signature
											? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/35 ring-2 ring-emerald-500/30 shadow-xs'
											: activeBucketSig && activeBucketSig !== bucket.signature
												? 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 opacity-65 hover:opacity-95'
												: 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/50 hover:border-emerald-400 dark:hover:border-emerald-600',
								]"
							>
								<div class="flex items-start justify-between gap-2 flex-wrap">
									<div class="space-y-0.5 min-w-0">
										<div
											class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 break-words"
										>
											{{ bucket.title }}
										</div>
										<div
											class="font-mono text-[10px] text-gray-500 dark:text-gray-400 flex items-center gap-2 flex-wrap"
										>
											<span>
												{{ bucket.rows.length }}
												{{
													bucket.rows.length === 1
														? "riga nel bucket"
														: "righe nel bucket"
												}}
											</span>
											<span
												v-if="bucket.excludedSameGroupRows.length > 0"
												class="text-red-600 dark:text-red-400 font-semibold"
											>
												({{ bucket.excludedSameGroupRows.length }}
												{{
													bucket.excludedSameGroupRows.length === 1
														? "esclusa da WHERE"
														: "escluse da WHERE"
												}})
											</span>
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
										Scartato
									</span>
								</div>

								<!-- Mini-righe reali dentro il bucket -->
								<div
									class="rounded-lg border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-x-auto"
								>
									<table
										v-if="bucket.rows.length > 0"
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
												v-for="item in bucket.rows"
												:key="item.rowKey"
												class="text-gray-700 dark:text-gray-300"
											>
												<td
													v-for="col in bucketMiniColumns"
													:key="col"
													class="px-2 py-1 whitespace-nowrap"
												>
													<span
														v-if="
															item.row[col] === null ||
															item.row[col] === undefined
														"
														class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
													>
														NULL
													</span>
													<span v-else>{{
														formatCellValue(item.row[col])
													}}</span>
												</td>
											</tr>
										</tbody>
									</table>
									<p
										v-else
										class="px-2.5 py-2 text-center font-mono text-[10px] text-gray-400 dark:text-gray-500"
									>
										0 righe nel gruppo globale
									</p>
								</div>

								<!-- Pill aggregazioni reali calcolate (Step 5) -->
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

				<!-- SEZIONE STEP 3: WHERE (sincronizzata con il gruppo selezionato) -->
				<div
					v-if="groupByAnalysis.hasWhere"
					class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
				>
					<div
						class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-2 flex-wrap"
					>
						<div class="flex items-center gap-2 flex-wrap">
							<Filter
								:size="14"
								class="text-amber-600 dark:text-amber-400 shrink-0"
							/>
							<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
								Step 3 · <code class="font-mono">WHERE</code> — Filtro Righe Singole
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
								{{ labeledRows.passedRows.length }} passano
							</span>
							<span
								v-if="labeledRows.excludedRows.length > 0"
								class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
							>
								{{ labeledRows.excludedRows.length }} scartate
							</span>
						</div>
					</div>

					<div class="overflow-x-auto">
						<table class="w-full text-left border-collapse font-mono text-[11px]">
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
							<tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
								<tr
									v-for="item in labeledRows.allRows"
									:key="item.rowKey"
									class="transition-colors"
									:class="[
										item.excluded
											? activeBucketSig &&
												item.bucketSignature === activeBucketSig
												? 'bg-red-100/80 dark:bg-red-950/55 text-red-800 dark:text-red-200 line-through'
												: 'bg-red-50/50 dark:bg-red-950/25 text-red-600/80 dark:text-red-400/80 line-through opacity-65'
											: activeBucketSig &&
												  item.bucketSignature === activeBucketSig
												? 'bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100 font-semibold'
												: activeBucketSig
													? 'text-gray-500 dark:text-gray-500 opacity-60'
													: 'text-gray-800 dark:text-gray-200',
									]"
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
										<span v-else>{{
											formatCellValue(item.row[col])
										}}</span>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</template>
		</template>
	</div>
</template>
