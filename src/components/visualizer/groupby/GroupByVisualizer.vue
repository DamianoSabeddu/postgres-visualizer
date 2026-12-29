<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type {
	GroupByPipelineSnapshot,
	TableSnapshot,
} from "../../../services/db";
import type { GroupByAnalysis, QueryMetadata } from "../../../services/ast";
import type { DbErrorInfo } from "../../../store/useDbStore";
import { useReducedMotion } from "../../../composables/useReducedMotion";
import GroupByErrorCard from "./GroupByErrorCard.vue";
import GroupByOverviewPanels from "./GroupByOverviewPanels.vue";
import GroupByPipelineHeader from "./GroupByPipelineHeader.vue";
import GroupByResultCard from "./GroupByResultCard.vue";
import GroupByStepPlayer from "./GroupByStepPlayer.vue";
import GroupByUnmappableCard from "./GroupByUnmappableCard.vue";
import { mapGroupByPipelineError } from "./errorMapper";
import {
	buildAstClauseChips,
	buildBuckets,
	buildLabeledPipelineRows,
	buildPipelineNodes,
	computeSelectedLineage,
	mapStageToPlayerPhase,
	matchResultRowsToBuckets,
	pickBucketMiniColumns,
} from "./pipelineModel";
import type { PipelineStageId, PlayerPhaseId } from "./types";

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
		labeledRows.value.allRows[0]?.row ?? labeledRows.value.passedRows[0]?.row;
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

const exitPlayerMode = () => {
	isPlaying.value = false;
	isPlayerActive.value = false;
	hasFinishedPlayback.value = false;
};

const jumpToPipelineStage = (stageId: PipelineStageId, active: boolean) => {
	if (!active || !isMappableToBuckets.value) return;
	const targetPhase = mapStageToPlayerPhase(stageId);
	if (!activePlayerPhases.value.includes(targetPhase)) return;

	if (isPlayerActive.value && !isPlaying.value && activePhase.value === targetPhase) {
		exitPlayerMode();
		return;
	}

	const currentIdx = activePhaseIndex.value;
	const targetIdx = activePlayerPhases.value.indexOf(targetPhase);
	isPlaying.value = false;
	stepDirection.value =
		isPlayerActive.value && targetIdx < currentIdx ? "back" : "forward";
	hasFinishedPlayback.value = targetIdx === activePlayerPhases.value.length - 1;
	isPlayerActive.value = true;
	activePhase.value = targetPhase;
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
		<!-- 1. BARRA PIPELINE COMPATTA + CONTROLLI ANIMAZIONE + CLAUSOLE AST -->
		<GroupByPipelineHeader
			:join-summary="groupByAnalysis?.joinSummary"
			:pipeline-error="pipelineError"
			:is-mappable-to-buckets="isMappableToBuckets"
			:is-player-active="isPlayerActive"
			:is-playing="isPlaying"
			:has-finished-playback="hasFinishedPlayback"
			:can-step-prev="canStepPrev"
			:can-step-next="canStepNext"
			:show-order-comparison="showOrderComparison"
			:pipeline-nodes="pipelineNodes"
			:ast-clause-chips="astClauseChips"
			:is-node-highlighted="isNodeHighlighted"
			@toggle-play="togglePlayAnimation"
			@step-prev="handleStepPrev"
			@step-next="handleStepNext"
			@exit-player="exitPlayerMode"
			@toggle-order-comparison="showOrderComparison = !showOrderComparison"
			@close-order-comparison="showOrderComparison = false"
			@jump-stage="jumpToPipelineStage"
		/>

		<!-- 2. HINT ESECUZIONE (solo se la query nell'editor è stata modificata dopo l'ultimo run) -->
		<div v-if="!pipelineError && isQueryDirty" class="shrink-0">
			<slot name="hint" />
		</div>

		<!-- 3. CASO A: ERRORE REALE POSTGRESQL / SINTASSI -->
		<GroupByErrorCard
			v-if="pipelineError"
			:pipeline-error="pipelineError"
		/>

		<!-- 4. CASO C: QUERY VALIDA NON MAPPABILE AI BUCKET -->
		<GroupByUnmappableCard
			v-else-if="!isMappableToBuckets"
			:reason="unmappableReason"
			:query-result="queryResult"
			:result-columns="resultColumns"
			@switch-panel="emit('switch-panel', $event)"
		/>

		<!-- 5. PIPELINE MAPPABILE ATTIVA: RISULTATO PRIMA DI TUTTO + PLAYER / PANORAMICA -->
		<template v-else-if="groupByAnalysis">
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

			<GroupByOverviewPanels
				v-else
				:analysis="groupByAnalysis"
				:buckets="buckets"
				:rejected-buckets-count="rejectedBucketsCount"
				:active-bucket-sig="activeBucketSig"
				:bucket-mini-columns="bucketMiniColumns"
				:preview-row-columns="previewRowColumns"
				:labeled-rows="labeledRows"
				@hover-bucket="hoveredBucketSig = $event"
				@select-bucket="handleSelectBucket"
			/>
		</template>
	</div>
</template>
