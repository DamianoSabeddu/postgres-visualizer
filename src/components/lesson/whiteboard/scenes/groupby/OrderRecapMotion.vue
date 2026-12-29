<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { CheckCircle2, XCircle } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	GroupByMotionMode,
	GroupByMotionSceneData,
	OrderClauseItem,
} from "../../../../../curriculum/types";
import { useStepTimers } from "../../../../../composables/useStepTimers";
import {
	getFunnelBarClass,
	getOrderAccentBadgeClass,
} from "./groupbyMotionShared";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const { t } = useI18n();

const { scheduleTimer, clearAll } = useStepTimers();

const revealedOrderSteps = ref(0);
const revealedFunnelSteps = ref(0);
const hoveredExecStep = ref<number | null>(null);

const writtenOrderClauses = computed<OrderClauseItem[]>(() =>
	[...(props.scene.orderClauses ?? [])].sort(
		(a, b) => a.writtenOrder - b.writtenOrder,
	),
);

const execOrderClauses = computed<OrderClauseItem[]>(() =>
	[...(props.scene.orderClauses ?? [])].sort(
		(a, b) => a.execStep - b.execStep,
	),
);

const runMode = (mode: GroupByMotionMode) => {
	clearAll();
	revealedOrderSteps.value = 0;
	revealedFunnelSteps.value = 0;
	hoveredExecStep.value = null;

	if (mode === "order-compare") {
		const total = props.scene.orderClauses?.length ?? 0;
		if (props.reducedMotion) {
			revealedOrderSteps.value = total;
			return;
		}
		const stepMs = props.direction === "back" ? 140 : 250;
		for (let i = 0; i < total; i++) {
			scheduleTimer(() => {
				revealedOrderSteps.value = i + 1;
			}, 160 + i * stepMs);
		}
		return;
	}

	if (mode === "order-recap") {
		const total = props.scene.funnelSteps?.length ?? 0;
		if (props.reducedMotion) {
			revealedFunnelSteps.value = total;
			return;
		}
		const stepMs = props.direction === "back" ? 130 : 230;
		for (let i = 0; i < total; i++) {
			scheduleTimer(() => {
				revealedFunnelSteps.value = i + 1;
			}, 160 + i * stepMs);
		}
	}
};

watch(
	() => props.scene.mode,
	(mode) => runMode(mode),
	{ immediate: true },
);

watch(
	() => props.reducedMotion,
	(reduced) => {
		if (reduced) runMode(props.scene.mode);
	},
);
</script>

<template>
	<div class="space-y-4">
		<!-- PASSAGGIO 1: Come la scrivi vs Come la esegue PostgreSQL -->
		<div
			v-if="scene.mode === 'order-compare'"
			class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
		>
			<!-- Colonna Sinistra: Query scritta nell'ordine SQL -->
			<div
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden flex flex-col"
			>
				<div
					class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
				>
					<span
						class="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
					>
						{{ t("whiteboard.motion.howYouWriteIt") }}
					</span>
					<span
						class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
					>
						{{ t("whiteboard.motion.sqlCodeOrder") }}
					</span>
				</div>

				<div class="p-3 space-y-1.5 flex-1">
					<div
						v-for="item in writtenOrderClauses"
						:key="`w-${item.execStep}`"
						@mouseenter="hoveredExecStep = item.execStep"
						@mouseleave="hoveredExecStep = null"
						class="gbm-order-row rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
						:class="
							item.isKeyJump
								? 'border-amber-300 dark:border-amber-600/80 bg-amber-50/85 dark:bg-amber-950/35 shadow-xs'
								: hoveredExecStep === item.execStep
									? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/30'
									: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60'
						"
					>
						<div class="flex items-center gap-2 min-w-0">
							<span
								class="font-mono text-[10px] font-bold text-gray-400 dark:text-gray-500 w-4 shrink-0"
							>
								{{ item.writtenOrder }}.
							</span>
							<code
								class="font-mono text-[11px] truncate"
								:class="
									item.isKeyJump
										? 'font-bold text-amber-900 dark:text-amber-200'
										: 'font-semibold text-gray-800 dark:text-gray-100'
								"
							>
								{{ item.sqlLine }}
							</code>
						</div>

						<span
							class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold"
							:class="
								item.isKeyJump
									? 'bg-amber-200/90 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 border-amber-400 dark:border-amber-600'
									: 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
							"
						>
							<span>{{
								t("common.stepNum", { step: item.execStep })
							}}</span>
						</span>
					</div>
				</div>
			</div>

			<!-- Colonna Destra: Sequenza verticale reale 1 -> 8 -->
			<div
				class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden flex flex-col"
			>
				<div
					class="px-3.5 py-2.5 bg-emerald-50/85 dark:bg-emerald-950/45 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2"
				>
					<span
						class="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200"
					>
						{{ t("whiteboard.motion.howPostgresRunsIt") }}
					</span>
					<span
						class="font-mono text-[10px] text-emerald-700/80 dark:text-emerald-300/80"
					>
						{{ t("whiteboard.motion.realOrderRange") }}
					</span>
				</div>

				<div class="p-3 space-y-1.5 flex-1">
					<div
						v-for="(item, idx) in execOrderClauses"
						:key="`e-${item.execStep}`"
						@mouseenter="hoveredExecStep = item.execStep"
						@mouseleave="hoveredExecStep = null"
						class="gbm-order-row rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
						:class="[
							idx < revealedOrderSteps
								? 'opacity-100 translate-y-0'
								: 'opacity-25 translate-y-1',
							item.isKeyJump
								? 'border-amber-300 dark:border-amber-600/80 bg-amber-50/90 dark:bg-amber-950/40 ring-1 ring-amber-400/50 dark:ring-amber-500/40'
								: hoveredExecStep === item.execStep
									? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35'
									: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/50',
						]"
					>
						<div class="flex items-center gap-2 min-w-0">
							<span
								class="inline-flex items-center justify-center w-5 h-5 rounded-full border font-mono text-[10px] font-bold shrink-0"
								:class="getOrderAccentBadgeClass(item.accent)"
							>
								{{ item.execStep }}
							</span>
							<span
								class="font-mono text-[11px] font-bold shrink-0"
								:class="
									item.isKeyJump
										? 'text-amber-900 dark:text-amber-200'
										: 'text-gray-900 dark:text-gray-100'
								"
							>
								{{ item.clause }}
							</span>
							<span
								v-if="item.isKeyJump"
								class="px-1.5 py-0.2 rounded text-[9px] font-sans font-bold bg-amber-200/90 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 shrink-0"
							>
								{{ t("whiteboard.motion.writtenFirst") }}
							</span>
						</div>

						<span
							class="text-[11px] text-gray-600 dark:text-gray-300 text-right truncate"
						>
							{{ item.microDesc }}
						</span>
					</div>
				</div>
			</div>
		</div>

		<!-- PASSAGGIO 2: Recap a imbuto + 2 regole d'oro -->
		<div v-else class="space-y-4">
			<!-- Flusso / Imbuto dei dati su vendite -->
			<div
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
			>
				<div
					class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
				>
					<span
						class="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
					>
						{{ t("whiteboard.motion.dataJourneyTitle") }}
					</span>
					<span
						class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
					>
						{{ t("whiteboard.motion.dataJourneySummary") }}
					</span>
				</div>

				<div class="p-3.5 space-y-2">
					<div
						v-for="(st, sIdx) in scene.funnelSteps ?? []"
						:key="st.step"
						class="gbm-order-row flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
						:class="
							sIdx < revealedFunnelSteps
								? 'opacity-100 translate-y-0'
								: 'opacity-20 translate-y-1'
						"
					>
						<div
							class="sm:w-[270px] shrink-0 flex items-center gap-2 min-w-0"
						>
							<span
								class="inline-flex items-center justify-center w-5 h-5 rounded-full font-mono text-[10px] font-bold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 shrink-0"
							>
								{{ st.step }}
							</span>
							<code
								class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
							>
								{{ st.clause }}
							</code>
						</div>

						<div class="flex-1 min-w-0">
							<div
								class="gbm-funnel-bar rounded-lg border px-3 py-1.5 flex items-center justify-between gap-2 min-w-[170px]"
								:class="getFunnelBarClass(st.accent)"
								:style="{
									width:
										sIdx < revealedFunnelSteps
											? `${st.widthPercent}%`
											: '28%',
								}"
							>
								<span
									class="font-mono text-[11px] font-bold whitespace-nowrap"
								>
									{{ st.countLabel }}
								</span>
								<span class="text-[10px] opacity-85 truncate">
									{{ st.detail }}
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>

			<!-- Le 2 regole d'oro -->
			<div
				v-if="scene.goldenRules && scene.goldenRules.length > 0"
				class="grid grid-cols-1 sm:grid-cols-2 gap-3"
			>
				<div
					v-for="rule in scene.goldenRules"
					:key="rule.id"
					class="rounded-xl border p-3.5 space-y-2"
					:class="
						rule.valid
							? 'border-emerald-300/90 dark:border-emerald-700/80 bg-emerald-50/75 dark:bg-emerald-950/35'
							: 'border-rose-300/90 dark:border-rose-800/80 bg-rose-50/75 dark:bg-rose-950/35'
					"
				>
					<div class="flex items-center gap-2">
						<CheckCircle2
							v-if="rule.valid"
							:size="15"
							class="text-emerald-600 dark:text-emerald-400 shrink-0"
						/>
						<XCircle
							v-else
							:size="15"
							class="text-rose-600 dark:text-rose-400 shrink-0"
						/>
						<span
							class="text-xs font-bold"
							:class="
								rule.valid
									? 'text-emerald-900 dark:text-emerald-100'
									: 'text-rose-900 dark:text-rose-100'
							"
						>
							{{ rule.title }}
						</span>
					</div>

					<code
						class="block font-mono text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
						:class="
							rule.valid
								? 'bg-white/85 dark:bg-gray-950/60 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200'
								: 'bg-white/85 dark:bg-gray-950/60 border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-300'
						"
					>
						{{ rule.example }}
					</code>

					<p
						class="text-[11px] leading-relaxed"
						:class="
							rule.valid
								? 'text-emerald-900/90 dark:text-emerald-200/90'
								: 'text-rose-900/90 dark:text-rose-200/90'
						"
					>
						{{ rule.explanation }}
					</p>
				</div>
			</div>
		</div>
	</div>
</template>

<style scoped>
.gbm-order-row {
	transition:
		opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
		background-color 280ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-funnel-bar {
	transition: width 540ms cubic-bezier(0.22, 1, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
	.gbm-order-row,
	.gbm-funnel-bar {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
}
</style>
