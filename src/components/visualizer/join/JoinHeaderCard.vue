<script setup lang="ts">
import { GitMerge, X, Layers } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { getJoinTypeMeta } from "./joinModel";
import type { ResolvedJoinStep, StepMatchingResult } from "./types";

defineProps<{
	currentStep: ResolvedJoinStep;
	joinSteps: ResolvedJoinStep[];
	safeStepIndex: number;
	leftRowCount: number;
	rightRowCount: number;
	stepMatching: StepMatchingResult;
	hasPinnedFocus: boolean;
}>();

const emit = defineEmits<{
	(e: "select-step", stepIndex: number): void;
	(e: "clear-focus"): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5 shadow-xs space-y-3"
	>
		<div class="flex items-center justify-between gap-2 flex-wrap">
			<div class="flex items-center gap-2 flex-wrap min-w-0">
				<span
					class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold border"
					:class="getJoinTypeMeta(currentStep.type).badgeClass"
				>
					<GitMerge :size="13" />
					<span>{{ getJoinTypeMeta(currentStep.type).label }}</span>
				</span>

				<span
					v-if="currentStep.type === 'CROSS'"
					class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70"
				>
					{{
						t("visualizers.join.cartesianProduct", {
							left: leftRowCount,
							right: rightRowCount,
							total: stepMatching.matchedCount,
						})
					}}
				</span>
				<span
					v-else-if="currentStep.onDisplay"
					class="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 break-all"
				>
					{{ currentStep.onDisplay }}
				</span>
			</div>

			<button
				v-if="hasPinnedFocus"
				@click="emit('clear-focus')"
				class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
			>
				<X :size="12" />
				<span>{{ t("common.clearSelection") }}</span>
			</button>
		</div>

		<!-- Contatori live + spiegazione sintetica -->
		<div class="flex items-center justify-between gap-3 flex-wrap">
			<p class="text-xs text-gray-500 dark:text-gray-400">
				{{ getJoinTypeMeta(currentStep.type).subtitle }}
			</p>

			<div class="flex items-center gap-2 flex-wrap">
				<span
					class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
				>
					<span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
					<span>{{
						t("visualizers.join.matchedRows", {
							count: stepMatching.matchedCount,
						})
					}}</span>
				</span>
				<span
					class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
				>
					<span class="w-1.5 h-1.5 rounded-full bg-sky-500" />
					<span>{{
						t("visualizers.join.nullRows", {
							count: stepMatching.nullCount,
						})
					}}</span>
				</span>
				<span
					class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700"
				>
					<span class="w-1.5 h-1.5 rounded-full bg-gray-400" />
					<span>{{
						t("visualizers.join.excludedRows", {
							count: stepMatching.excludedCount,
						})
					}}</span>
				</span>
			</div>
		</div>

		<!-- Switcher per JOIN a catena (3+ tabelle) -->
		<div
			v-if="joinSteps.length > 1"
			class="pt-2.5 border-t border-gray-100 dark:border-gray-800 flex items-center gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
			>
				<Layers :size="12" />
				<span>{{ t("visualizers.join.joinChain") }}</span>
			</span>
			<button
				v-for="step in joinSteps"
				:key="step.stepIndex"
				@click="emit('select-step', step.stepIndex)"
				class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer"
				:class="
					step.stepIndex === safeStepIndex
						? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
						: 'bg-gray-50 dark:bg-gray-800/80 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-400 dark:hover:border-emerald-700'
				"
			>
				<span>{{ t("common.passNum", { step: step.stepIndex + 1 }) }}</span>
				<span>{{ step.leftTable }} ⋈ {{ step.rightTable }}</span>
				<span
					class="px-1 py-0.2 rounded text-[9px] font-bold"
					:class="
						step.stepIndex === safeStepIndex
							? 'bg-white/20 text-white'
							: 'bg-gray-200/80 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
					"
				>
					{{ step.type }}
				</span>
			</button>
		</div>
	</div>
</template>
