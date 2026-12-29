<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Sparkles, MousePointerClick } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { ForeignKeyRelation, TableSnapshot } from "../../../services/db";
import type { JoinAnalysis } from "../../../services/ast";
import type { DbErrorInfo } from "../../../store/useDbStore";
import JoinEmptyState from "./JoinEmptyState.vue";
import JoinHeaderCard from "./JoinHeaderCard.vue";
import JoinResultTableCard from "./JoinResultTableCard.vue";
import JoinSourceTableCard from "./JoinSourceTableCard.vue";
import JoinSvgOverlay from "./JoinSvgOverlay.vue";
import {
	buildFullChainLineage,
	computeResultRowMappings,
	computeSpotlightSets,
} from "./joinLineage";
import {
	buildJoinSteps,
	computeStepMatching,
	getTableFields,
} from "./joinModel";
import type { ResolvedJoinStep, SpotlightFocus } from "./types";
import { useJoinSvgOverlay } from "./useJoinSvgOverlay";

const props = withDefaults(
	defineProps<{
		tablesData: Record<string, TableSnapshot>;
		foreignKeys: ForeignKeyRelation[];
		joinAnalysis?: JoinAnalysis | null;
		queryResult: Record<string, any>[];
		lastError?: DbErrorInfo | null;
		lastSql?: string;
	}>(),
	{
		joinAnalysis: null,
		lastError: null,
		lastSql: "",
	},
);

const { t } = useI18n();

const activeJoinStep = ref(0);
const hoveredFocus = ref<SpotlightFocus | null>(null);
const pinnedFocus = ref<SpotlightFocus | null>(null);
const stageContainerRef = ref<HTMLElement | null>(null);

const activeFocus = computed<SpotlightFocus | null>(
	() => pinnedFocus.value ?? hoveredFocus.value,
);

const clearFocus = () => {
	pinnedFocus.value = null;
	hoveredFocus.value = null;
};

const togglePinFocus = (focus: SpotlightFocus) => {
	const current = pinnedFocus.value;
	if (current && current.kind === focus.kind) {
		if (
			(current.kind === "edge" &&
				focus.kind === "edge" &&
				current.edgeId === focus.edgeId) ||
			(current.kind !== "edge" &&
				focus.kind !== "edge" &&
				current.index === focus.index)
		) {
			pinnedFocus.value = null;
			return;
		}
	}
	pinnedFocus.value = focus;
};

watch(
	() => [props.joinAnalysis, props.queryResult, props.lastSql],
	() => {
		activeJoinStep.value = 0;
		pinnedFocus.value = null;
		hoveredFocus.value = null;
	},
	{ deep: true },
);

watch(activeJoinStep, () => {
	pinnedFocus.value = null;
	hoveredFocus.value = null;
});

const joinSteps = computed<ResolvedJoinStep[]>(() =>
	buildJoinSteps(props.joinAnalysis, props.tablesData, props.foreignKeys),
);

const safeStepIndex = computed(() => {
	if (joinSteps.value.length === 0) return 0;
	return Math.min(Math.max(activeJoinStep.value, 0), joinSteps.value.length - 1);
});

const currentStep = computed<ResolvedJoinStep | null>(
	() => joinSteps.value[safeStepIndex.value] ?? null,
);

const leftRows = computed<Record<string, any>[]>(() => {
	const step = currentStep.value;
	return step ? (props.tablesData[step.leftTable]?.rows ?? []) : [];
});

const rightRows = computed<Record<string, any>[]>(() => {
	const step = currentStep.value;
	return step ? (props.tablesData[step.rightTable]?.rows ?? []) : [];
});

const leftFields = computed<string[]>(() => {
	const step = currentStep.value;
	return step ? getTableFields(props.tablesData, step.leftTable) : [];
});

const rightFields = computed<string[]>(() => {
	const step = currentStep.value;
	return step ? getTableFields(props.tablesData, step.rightTable) : [];
});

const stepMatching = computed(() =>
	computeStepMatching(currentStep.value, leftRows.value, rightRows.value),
);

const fullChainLineage = computed(() =>
	buildFullChainLineage(props.joinAnalysis, joinSteps.value, props.tablesData),
);

const resultRowMappings = computed(() =>
	computeResultRowMappings(
		currentStep.value,
		fullChainLineage.value,
		props.queryResult,
		props.tablesData,
	),
);

const spotlightSets = computed(() =>
	computeSpotlightSets(
		activeFocus.value,
		stepMatching.value.pairs,
		resultRowMappings.value,
	),
);

const { computedEdges, computedNullStubs, uniqueLeftPorts, uniqueRightPorts } =
	useJoinSvgOverlay({
		stageContainerRef,
		currentStep,
		stepMatching,
		spotlightSets,
		watchSources: () => [
			props.tablesData,
			props.joinAnalysis,
			props.queryResult,
			safeStepIndex.value,
			activeFocus.value,
		],
	});

const resultColumns = computed<string[]>(() => {
	const first = props.queryResult[0];
	return first ? Object.keys(first) : [];
});

const availableDatasetTables = computed(() =>
	Object.keys(props.tablesData).sort(),
);
</script>

<template>
	<div
		class="flex-1 flex flex-col overflow-y-auto p-4 sm:p-5 gap-4 bg-gray-50 dark:bg-gray-950 transition-colors duration-300"
	>
		<!-- SLOT HINT / ERRORI SQL -->
		<div v-if="lastError" class="shrink-0">
			<slot name="hint" />
		</div>

		<!-- MODALITÀ ATTIVA: QUERY CON JOIN -->
		<template v-if="currentStep">
			<!-- 1. HEADER SEMANTICO DELLA JOIN ATTIVA -->
			<JoinHeaderCard
				:current-step="currentStep"
				:join-steps="joinSteps"
				:safe-step-index="safeStepIndex"
				:left-row-count="leftRows.length"
				:right-row-count="rightRows.length"
				:step-matching="stepMatching"
				:has-pinned-focus="Boolean(pinnedFocus)"
				@select-step="activeJoinStep = $event"
				@clear-focus="clearFocus"
			/>

			<!-- 2. AREA DI MATCHING RIGA-PER-RIGA CON ARCHI SVG -->
			<div
				class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between gap-2 flex-wrap"
				>
					<span
						class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300"
					>
						<Sparkles :size="13" class="text-emerald-500" />
						<span>{{ t("visualizers.join.matchingTitle") }}</span>
					</span>
					<span
						class="inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500"
					>
						<MousePointerClick :size="12" />
						<span v-if="currentStep.type === 'CROSS'">
							{{ t("visualizers.join.crossHoverHint") }}
						</span>
						<span v-else>
							{{ t("visualizers.join.defaultHoverHint") }}
						</span>
					</span>
				</div>

				<div
					class="p-4 overflow-x-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
				>
					<div ref="stageContainerRef" class="relative min-w-full">
						<div
							class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_132px_minmax(0,1fr)] items-start gap-y-4"
						>
							<JoinSourceTableCard
								side="left"
								:table-name="currentStep.leftTable"
								:alias="currentStep.leftAlias"
								:join-column="currentStep.leftColumn"
								:join-type="currentStep.type"
								:fields="leftFields"
								:rows="leftRows"
								:opposite-row-count="rightRows.length"
								:statuses="stepMatching.leftStatuses"
								:foreign-keys="foreignKeys"
								:spotlight-sets="spotlightSets"
								@hover-focus="hoveredFocus = $event"
								@toggle-pin="togglePinFocus"
							/>

							<!-- CORRIDOIO CENTRALE DEDICATO (132px su md+) -->
							<div
								class="hidden md:flex flex-col items-center justify-center self-stretch pointer-events-none select-none"
							/>

							<JoinSourceTableCard
								side="right"
								:table-name="currentStep.rightTable"
								:alias="currentStep.rightAlias"
								:join-column="currentStep.rightColumn"
								:join-type="currentStep.type"
								:fields="rightFields"
								:rows="rightRows"
								:opposite-row-count="leftRows.length"
								:statuses="stepMatching.rightStatuses"
								:foreign-keys="foreignKeys"
								:spotlight-sets="spotlightSets"
								@hover-focus="hoveredFocus = $event"
								@toggle-pin="togglePinFocus"
							/>
						</div>

						<JoinSvgOverlay
							:computed-edges="computedEdges"
							:computed-null-stubs="computedNullStubs"
							:unique-left-ports="uniqueLeftPorts"
							:unique-right-ports="uniqueRightPorts"
						/>
					</div>
				</div>
			</div>

			<!-- 3. TABELLA RISULTATO LIVE SINCRONIZZATA (PGLITE) -->
			<JoinResultTableCard
				:query-result="queryResult"
				:result-columns="resultColumns"
				:spotlight-sets="spotlightSets"
				:join-type="currentStep.type"
				@hover-focus="hoveredFocus = $event"
				@toggle-pin="togglePinFocus"
			/>
		</template>

		<!-- STATO SENZA JOIN: PANORAMICA TABELLE DEL DATASET + INVITO -->
		<JoinEmptyState
			v-else
			:available-dataset-tables="availableDatasetTables"
			:tables-data="tablesData"
			:foreign-keys="foreignKeys"
			:query-result="queryResult"
			:result-columns="resultColumns"
			:last-error="lastError"
		/>

		<!-- FOOTER HINT QUANDO NON CI SONO ERRORI -->
		<div v-if="!lastError" class="shrink-0 pt-1 text-center">
			<slot name="hint" />
		</div>
	</div>
</template>
