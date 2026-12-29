<script setup lang="ts">
import { computed } from "vue";
import {
	ArrowLeftRight,
	ArrowRight,
	ChevronLeft,
	ChevronRight,
	Layers,
	LayoutGrid,
	Pause,
	Play,
	RotateCcw,
	X,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { getOrderComparisonRows } from "./formatters";
import type {
	AstClauseChip,
	GroupByPipelineError,
	PipelineNode,
	PipelineStageId,
} from "./types";

defineProps<{
	joinSummary?: string;
	pipelineError: GroupByPipelineError | null;
	isMappableToBuckets: boolean;
	isPlayerActive: boolean;
	isPlaying: boolean;
	hasFinishedPlayback: boolean;
	canStepPrev: boolean;
	canStepNext: boolean;
	showOrderComparison: boolean;
	pipelineNodes: PipelineNode[];
	astClauseChips: AstClauseChip[];
	isNodeHighlighted: (stageId: PipelineStageId) => boolean;
}>();

const emit = defineEmits<{
	(e: "toggle-play"): void;
	(e: "step-prev"): void;
	(e: "step-next"): void;
	(e: "exit-player"): void;
	(e: "toggle-order-comparison"): void;
	(e: "close-order-comparison"): void;
	(e: "jump-stage", stageId: PipelineStageId, active: boolean): void;
}>();

const { t } = useI18n();
const orderComparisonRows = computed(() => getOrderComparisonRows());
</script>

<template>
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
					{{ t("visualizers.groupby.execOrderTitle") }}
				</h3>
				<span
					v-if="joinSummary"
					class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
				>
					{{ joinSummary }}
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
						@click="emit('toggle-play')"
						class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
						:class="
							isPlaying
								? 'bg-amber-500 hover:bg-amber-600 text-white'
								: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
						"
						:title="
							isPlaying
								? t('visualizers.groupby.pauseTooltip')
								: t('visualizers.groupby.playTooltip')
						"
					>
						<Pause v-if="isPlaying" :size="11" />
						<RotateCcw v-else-if="hasFinishedPlayback" :size="11" />
						<Play v-else :size="11" class="fill-current" />
						<span>
							{{
								isPlaying
									? t("visualizers.groupby.pause")
									: hasFinishedPlayback
										? t("common.replay")
										: t("visualizers.groupby.play")
							}}
						</span>
					</button>

					<div
						class="inline-flex items-center rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 overflow-hidden"
					>
						<button
							type="button"
							@click="emit('step-prev')"
							:disabled="!canStepPrev"
							:title="t('visualizers.groupby.prevStepTooltip')"
							:aria-label="
								t('visualizers.groupby.prevStepTooltip')
							"
							class="px-1.5 py-1 text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
						>
							<ChevronLeft :size="13" />
						</button>
						<button
							type="button"
							@click="emit('step-next')"
							:disabled="!canStepNext"
							:title="t('visualizers.groupby.nextStepTooltip')"
							:aria-label="
								t('visualizers.groupby.nextStepTooltip')
							"
							class="px-1.5 py-1 border-l border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
						>
							<ChevronRight :size="13" />
						</button>
					</div>

					<button
						v-if="isPlayerActive"
						type="button"
						@click="emit('exit-player')"
						:title="t('visualizers.groupby.fullViewTooltip')"
						class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
					>
						<LayoutGrid :size="11" />
						<span>{{ t("visualizers.groupby.fullView") }}</span>
					</button>
				</template>

				<button
					type="button"
					@click="emit('toggle-order-comparison')"
					class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer"
					:class="
						showOrderComparison
							? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
							: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
					"
				>
					<ArrowLeftRight :size="11" />
					<span class="hidden sm:inline">{{
						t("visualizers.groupby.writeVsExec")
					}}</span>
					<span class="sm:hidden">{{
						t("visualizers.groupby.orderShort")
					}}</span>
				</button>
			</div>
		</div>

		<!-- Nodi 1..9 in flex-wrap compatto (nessun overflow/taglio in split-screen) -->
		<div class="px-3.5 py-2.5 space-y-2">
			<div class="flex flex-wrap items-center gap-1.5">
				<template v-for="(node, idx) in pipelineNodes" :key="node.id">
					<button
						type="button"
						@click="emit('jump-stage', node.id, node.active)"
						:disabled="!node.active || Boolean(pipelineError)"
						:title="
							node.blocked
								? t('visualizers.groupby.nodeTooltips.blocked', {
										label: node.label,
									})
								: node.active
									? t('visualizers.groupby.nodeTooltips.active', {
											step: node.step,
											label: node.label,
										})
									: t(
											'visualizers.groupby.nodeTooltips.inactive',
											{ label: node.label },
										)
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
					{{ t("visualizers.groupby.sqlClauses") }}
				</span>
				<button
					v-for="chip in astClauseChips"
					:key="chip.id"
					type="button"
					:disabled="Boolean(pipelineError)"
					@click="emit('jump-stage', chip.stageId, chip.active)"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] transition-all max-w-full"
					:class="[
						pipelineError?.blockedStage === chip.stageId
							? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 font-bold'
							: isNodeHighlighted(chip.stageId)
								? 'bg-emerald-600 border-emerald-600 text-white font-semibold cursor-pointer'
								: 'bg-gray-50 dark:bg-gray-950/70 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:border-emerald-400 dark:hover:border-emerald-600 cursor-pointer',
					]"
					:title="
						t('visualizers.groupby.clauseTooltip', {
							clause: chip.clause,
							step: chip.execStep,
						})
					"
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
					{{ t("visualizers.groupby.orderCompareBannerPrefix") }}
					<code class="font-mono">SELECT</code>
					{{ t("visualizers.groupby.orderCompareBannerMid") }}
				</p>
				<button
					type="button"
					@click="emit('close-order-comparison')"
					class="text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200 cursor-pointer"
					:title="t('visualizers.groupby.closeCompareTooltip')"
					:aria-label="t('visualizers.groupby.closeCompareTooltip')"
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
							{{
								t("visualizers.groupby.writtenRank", {
									rank: item.written,
								})
							}}
						</span>
						<span
							class="font-mono font-bold text-gray-800 dark:text-gray-100 shrink-0"
						>
							{{ item.clause }}
						</span>
						<span class="text-gray-500 dark:text-gray-400 truncate text-[10px]">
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
						{{ t("common.stepNum", { step: item.exec }) }}
					</span>
				</div>
			</div>
		</div>
	</div>
</template>
