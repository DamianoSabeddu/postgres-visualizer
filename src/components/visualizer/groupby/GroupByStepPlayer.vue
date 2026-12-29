<script setup lang="ts">
import { computed, ref } from "vue";
import {
	Database,
	Filter,
	Layers,
	Calculator,
	Sparkles,
} from "lucide-vue-next";
import type { GroupByAnalysis } from "../../../services/ast";
import GroupByPlayerBucketsStage from "./GroupByPlayerBucketsStage.vue";
import GroupByPlayerFlatStage from "./GroupByPlayerFlatStage.vue";
import type { BucketItem, LabeledRow, PlayerPhaseId } from "./types";
import { isFlatPhase, useGroupByStepMotion } from "./useGroupByStepMotion";

const props = defineProps<{
	activePhase: PlayerPhaseId;
	isPlaying: boolean;
	direction: "forward" | "back";
	analysis: GroupByAnalysis;
	allRows: LabeledRow[];
	passedRows: LabeledRow[];
	excludedRows: LabeledRow[];
	buckets: BucketItem[];
	previewColumns: string[];
	miniColumns: string[];
	queryResultCount: number;
	executionId: number;
	reducedMotion: boolean;
	selectedBucketSig: string | null;
}>();

const emit = defineEmits<{
	(e: "phase-done", phase: PlayerPhaseId): void;
	(e: "select-bucket", sig: string): void;
}>();

const stageRef = ref<HTMLElement | null>(null);

const {
	renderedPhase,
	isFlipActive,
	whereScannedCount,
	revealedAggCount,
	evaluatedHavingCount,
} = useGroupByStepMotion({
	stageRef,
	getActivePhase: () => props.activePhase,
	getIsPlaying: () => props.isPlaying,
	getDirection: () => props.direction,
	getAllRows: () => props.allRows,
	getPassedRows: () => props.passedRows,
	getBuckets: () => props.buckets,
	getExecutionId: () => props.executionId,
	getReducedMotion: () => props.reducedMotion,
	onPhaseDone: (phase) => emit("phase-done", phase),
});

const visibleFlatColumns = computed(() => props.previewColumns.slice(0, 5));

const phaseMeta = computed(() => {
	switch (renderedPhase.value) {
		case "from":
			return {
				icon: Database,
				badge: props.analysis.hasJoin
					? "Step 1–2 · FROM + JOIN"
					: "Step 1 · FROM",
				title: props.analysis.hasJoin
					? `Caricamento e unione tabelle (${props.analysis.joinSummary})`
					: `Lettura righe dalla tabella ${props.analysis.fromTable}`,
				subtitle: `${props.allRows.length} ${props.allRows.length === 1 ? "riga reale caricata" : "righe reali caricate"} da PGlite.`,
			};
		case "where":
			return {
				icon: Filter,
				badge: "Step 3 · WHERE",
				title: `Scansione righe singole: ${props.analysis.whereSummary || "filtro attivo"}`,
				subtitle: `${props.passedRows.length} passano ai bucket · ${props.excludedRows.length} scartate subito.`,
			};
		case "groupby":
			return {
				icon: Layers,
				badge: "Step 4 · GROUP BY",
				title:
					props.analysis.groupByColumns.length > 0
						? `Smistamento nei bucket reali per ${props.analysis.groupByColumns.join(", ")}`
						: "Raggruppamento globale (tutta la tabella in 1 bucket)",
				subtitle: `${props.buckets.length} ${props.buckets.length === 1 ? "bucket creato" : "bucket creati"} dai valori reali trovati.`,
			};
		case "aggregates":
			return {
				icon: Calculator,
				badge: "Step 5 · Aggregazioni",
				title: "Calcolo funzioni aggregate dentro ogni bucket",
				subtitle: props.analysis.aggregates
					.map((a) => `${a.fn}(${a.distinct ? "DISTINCT " : ""}${a.arg})`)
					.join(" · "),
			};
		case "having":
			return {
				icon: Filter,
				badge: "Step 6 · HAVING",
				title: `Cancello sui bucket: ${props.analysis.havingSummary || "filtro gruppi"}`,
				subtitle:
					"HAVING valuta i risultati aggregati di ogni gruppo dopo Step 5.",
			};
		case "result":
			return {
				icon: Sparkles,
				badge: "Step 7–9 · SELECT / ORDER BY / LIMIT",
				title: "Proiezione finale pronta nella tabella Risultato Query",
				subtitle: `${props.queryResultCount} ${props.queryResultCount === 1 ? "riga restituita" : "righe restituite"} da PostgreSQL.`,
			};
	}
});

const showAggregatesInBuckets = computed(
	() =>
		renderedPhase.value === "aggregates" ||
		renderedPhase.value === "having" ||
		renderedPhase.value === "result",
);

const showHavingInBuckets = computed(
	() =>
		props.analysis.hasHaving &&
		(renderedPhase.value === "having" || renderedPhase.value === "result"),
);
</script>

<template>
	<div
		ref="stageRef"
		class="shrink-0 rounded-xl border-2 border-emerald-400/80 dark:border-emerald-600/80 bg-white dark:bg-gray-900 shadow-xs transition-all"
		:class="isFlipActive ? 'overflow-visible' : 'overflow-hidden'"
	>
		<!-- Intestazione fase attiva del player -->
		<div
			class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-emerald-50/70 dark:bg-emerald-950/35 flex items-center justify-between gap-2 flex-wrap rounded-t-xl"
		>
			<div class="flex items-center gap-2 min-w-0 flex-wrap">
				<span
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-emerald-600 text-white shrink-0"
				>
					<component :is="phaseMeta.icon" :size="11" />
					<span>{{ phaseMeta.badge }}</span>
				</span>
				<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
					{{ phaseMeta.title }}
				</span>
			</div>
			<span class="font-mono text-[10px] text-gray-600 dark:text-gray-300">
				{{ phaseMeta.subtitle }}
			</span>
		</div>

		<!-- Corpo del player (switch diretto v-if/v-else per FLIP FIRST -> LAST su nextTick) -->
		<div
			class="p-3.5 space-y-3"
			:class="isFlipActive ? 'overflow-visible' : ''"
		>
			<GroupByPlayerFlatStage
				v-if="isFlatPhase(renderedPhase)"
				:rendered-phase="renderedPhase"
				:all-rows="allRows"
				:visible-flat-columns="visibleFlatColumns"
				:where-scanned-count="whereScannedCount"
				:is-flip-active="isFlipActive"
			/>

			<GroupByPlayerBucketsStage
				v-else
				:rendered-phase="renderedPhase"
				:buckets="buckets"
				:mini-columns="miniColumns"
				:query-result-count="queryResultCount"
				:selected-bucket-sig="selectedBucketSig"
				:show-aggregates-in-buckets="showAggregatesInBuckets"
				:show-having-in-buckets="showHavingInBuckets"
				:revealed-agg-count="revealedAggCount"
				:evaluated-having-count="evaluatedHavingCount"
				:is-flip-active="isFlipActive"
				@select-bucket="emit('select-bucket', $event)"
			/>
		</div>
	</div>
</template>
