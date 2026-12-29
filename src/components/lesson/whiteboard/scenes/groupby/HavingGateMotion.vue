<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
	ArrowDown,
	CheckCircle2,
	Filter,
	Sparkles,
	XCircle,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	GroupByMotionBucket,
	GroupByMotionMode,
	GroupByMotionSceneData,
} from "../../../../../curriculum/types";
import { useStepTimers } from "../../../../../composables/useStepTimers";
import {
	buildRowsById,
	getBucketRows,
	getCategoryDotClass,
} from "./groupbyMotionShared";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const { t } = useI18n();

const { scheduleTimer, clearAll } = useStepTimers();

const inspectingBucketIdx = ref(-1);
const evaluatedBucketCount = ref(0);

const rowsById = computed(() => buildRowsById(props.scene.rows));
const bucketsList = computed<GroupByMotionBucket[]>(
	() => props.scene.buckets ?? [],
);
const acceptedBuckets = computed<GroupByMotionBucket[]>(() =>
	bucketsList.value.filter((b) => b.passesHaving),
);

const runMode = (mode: GroupByMotionMode) => {
	clearAll();
	const buckets = bucketsList.value;
	inspectingBucketIdx.value = -1;
	evaluatedBucketCount.value = 0;

	if (mode === "having-gate") {
		if (props.reducedMotion) {
			inspectingBucketIdx.value = -1;
			evaluatedBucketCount.value = buckets.length;
			return;
		}
		const groupMs = props.direction === "back" ? 600 : 950;
		const inspectLeadMs = Math.round(groupMs * 0.45);
		buckets.forEach((_, idx) => {
			scheduleTimer(() => {
				inspectingBucketIdx.value = idx;
			}, 220 + idx * groupMs);

			scheduleTimer(() => {
				evaluatedBucketCount.value = idx + 1;
				if (idx === buckets.length - 1) {
					inspectingBucketIdx.value = -1;
				}
			}, 220 + idx * groupMs + inspectLeadMs);
		});
		return;
	}

	if (mode === "having-result") {
		inspectingBucketIdx.value = -1;
		evaluatedBucketCount.value = buckets.length;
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

const getBucketHavingState = (
	bucket: GroupByMotionBucket,
	idx: number,
): "idle" | "inspecting" | "accepted" | "rejected" => {
	if (props.scene.mode === "having-ready") return "idle";
	if (props.scene.mode === "having-result") {
		return bucket.passesHaving ? "accepted" : "rejected";
	}
	if (idx < evaluatedBucketCount.value) {
		return bucket.passesHaving ? "accepted" : "rejected";
	}
	if (idx === inspectingBucketIdx.value) return "inspecting";
	return "idle";
};
</script>

<template>
	<div class="space-y-3">
		<!-- Richiamo discreto al filtro WHERE avvenuto prima -->
		<div
			v-if="scene.whereReminder"
			class="rounded-lg border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/75 dark:bg-violet-950/35 px-3 py-1.5 flex items-center gap-2 text-[11px] text-violet-900 dark:text-violet-200"
		>
			<Filter
				:size="12"
				class="text-violet-600 dark:text-violet-400 shrink-0"
			/>
			<span>{{ scene.whereReminder }}</span>
		</div>

		<!-- I 3 bucket raggruppati -->
		<div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
			<div
				v-for="(bucket, bIdx) in bucketsList"
				:key="bucket.id"
				class="gbm-having-card rounded-xl border p-3 flex flex-col justify-between gap-2.5"
				:class="
					getBucketHavingState(bucket, bIdx) === 'inspecting'
						? 'border-purple-400 dark:border-purple-500 bg-purple-50/45 dark:bg-purple-950/30 ring-2 ring-purple-400/50 dark:ring-purple-500/40 scale-[1.02]'
						: getBucketHavingState(bucket, bIdx) === 'accepted'
							? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25 shadow-xs'
							: getBucketHavingState(bucket, bIdx) === 'rejected'
								? 'border-dashed border-2 border-red-400 dark:border-red-700 bg-red-50/55 dark:bg-red-950/30 opacity-60'
								: 'border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs'
				"
			>
				<div class="space-y-2">
					<div
						class="flex items-center justify-between gap-2 flex-wrap"
					>
						<span
							class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
						>
							<span
								class="w-2 h-2 rounded-full shrink-0"
								:class="getCategoryDotClass(bucket.categoria)"
							/>
							<span>{{ bucket.categoria }}</span>
						</span>

						<Transition name="gbm-pill-fade" mode="out-in">
							<span
								v-if="
									getBucketHavingState(bucket, bIdx) ===
									'inspecting'
								"
								key="insp"
								class="px-2 py-0.5 rounded-full font-mono text-[9px] font-bold bg-purple-100 dark:bg-purple-900/70 text-purple-800 dark:text-purple-200"
							>
								{{ t("common.checking") }}
							</span>
							<span
								v-else-if="
									getBucketHavingState(bucket, bIdx) ===
									'accepted'
								"
								key="acc"
								class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-sans text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200"
							>
								<CheckCircle2 :size="10" />
								<span>{{ t("common.accepted") }}</span>
							</span>
							<span
								v-else-if="
									getBucketHavingState(bucket, bIdx) ===
									'rejected'
								"
								key="rej"
								class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-sans text-[10px] font-semibold bg-red-100 dark:bg-red-900/70 text-red-700 dark:text-red-300"
							>
								<XCircle :size="10" />
								<span>{{ t("common.rejected") }}</span>
							</span>
						</Transition>
					</div>

					<div class="space-y-1 font-mono text-[10px]">
						<div
							v-for="row in getBucketRows(bucket, rowsById)"
							:key="row.id"
							class="px-2 py-1 rounded bg-gray-50/90 dark:bg-gray-950/70 border border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
						>
							<span>#{{ row.id }} · {{ row.agente }}</span>
							<span class="font-semibold">{{
								row.importoLabel
							}}</span>
						</div>
					</div>
				</div>

				<div
					class="flex items-center justify-between gap-1.5 pt-2 border-t border-gray-100 dark:border-gray-800 font-mono text-[10px]"
				>
					<span
						class="px-2 py-0.5 rounded-md border font-semibold"
						:class="
							getBucketHavingState(bucket, bIdx) === 'rejected'
								? 'bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800'
								: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
						"
					>
						COUNT(*) = <strong>{{ bucket.count }}</strong>
					</span>
					<span
						v-if="
							getBucketHavingState(bucket, bIdx) === 'accepted' ||
							getBucketHavingState(bucket, bIdx) === 'rejected'
						"
						class="text-[10px] font-bold"
						:class="
							bucket.passesHaving
								? 'text-emerald-700 dark:text-emerald-300'
								: 'text-red-600 dark:text-red-400'
						"
					>
						{{ bucket.havingReason }}
					</span>
					<span v-else class="text-gray-400 dark:text-gray-500">
						SUM = {{ bucket.sumLabel }}
					</span>
				</div>
			</div>
		</div>

		<!-- Barra Cancello Filtro HAVING -->
		<div
			class="rounded-xl border-2 border-dashed px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap transition-colors duration-500"
			:class="
				scene.mode === 'having-gate' || scene.mode === 'having-result'
					? 'border-purple-400 dark:border-purple-600 bg-purple-50/75 dark:bg-purple-950/35'
					: 'border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80'
			"
		>
			<div class="flex items-center gap-2">
				<Filter
					:size="14"
					class="text-purple-600 dark:text-purple-400 shrink-0"
				/>
				<span
					class="font-mono text-xs font-bold text-purple-900 dark:text-purple-200"
				>
					{{ scene.havingExpression || "HAVING COUNT(*) >= 2" }}
				</span>
			</div>
			<span
				class="font-mono text-[10px] font-semibold text-purple-700/85 dark:text-purple-300/85"
			>
				{{
					scene.mode === "having-ready"
						? t("whiteboard.motion.havingReady")
						: scene.mode === "having-gate"
							? t("whiteboard.motion.havingEvaluated", {
									evaluated: evaluatedBucketCount,
									total: bucketsList.length,
								})
							: t("whiteboard.motion.havingSummary", {
									accepted: acceptedBuckets.length,
									rejected:
										bucketsList.length -
										acceptedBuckets.length,
								})
				}}
			</span>
		</div>

		<!-- Risultato finale (Passo 3) -->
		<Transition name="gbm-result-in">
			<div v-if="scene.mode === 'having-result'" class="space-y-2.5">
				<div class="flex justify-center">
					<ArrowDown :size="15" class="text-emerald-500" />
				</div>
				<div
					class="rounded-xl border border-emerald-300/80 dark:border-emerald-800/70 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
				>
					<div
						class="px-3.5 py-2 bg-emerald-50/85 dark:bg-emerald-950/45 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2"
					>
						<span
							class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
						>
							<Sparkles :size="13" />
							<span>{{
								t("whiteboard.motion.havingFinalTitle")
							}}</span>
						</span>
						<span
							class="font-mono text-[10px] text-red-600/85 dark:text-red-400/85"
						>
							{{ t("whiteboard.motion.havingExcludedBadge") }}
						</span>
					</div>
					<div class="overflow-x-auto">
						<table
							class="w-full text-left border-collapse font-mono text-xs"
						>
							<thead>
								<tr
									class="border-b border-gray-200 dark:border-gray-800 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300"
								>
									<th class="px-3 py-1.5 font-semibold">
										categoria
									</th>
									<th class="px-3 py-1.5 font-semibold">
										num_vendite
									</th>
									<th class="px-3 py-1.5 font-semibold">
										totale
									</th>
								</tr>
							</thead>
							<tbody
								class="divide-y divide-gray-100 dark:divide-gray-800/70"
							>
								<tr
									v-for="b in acceptedBuckets"
									:key="b.id"
									class="bg-emerald-50/45 dark:bg-emerald-950/20 text-gray-900 dark:text-gray-100"
								>
									<td class="px-3 py-2 font-semibold">
										{{ b.categoria }}
									</td>
									<td class="px-3 py-2">
										{{ b.count }}
									</td>
									<td class="px-3 py-2 font-semibold">
										{{ b.sumLabel }}
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</Transition>
	</div>
</template>

<style scoped>
.gbm-having-card {
	transition:
		background-color 520ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 520ms cubic-bezier(0.22, 1, 0.36, 1),
		opacity 520ms cubic-bezier(0.22, 1, 0.36, 1),
		box-shadow 520ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-pill-fade-enter-active,
.gbm-pill-fade-leave-active {
	transition:
		opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}
.gbm-pill-fade-enter-from {
	opacity: 0;
	transform: translateY(6px);
}
.gbm-pill-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

.gbm-result-in-enter-active,
.gbm-result-in-leave-active {
	transition:
		opacity 480ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 480ms cubic-bezier(0.22, 1, 0.36, 1);
}
.gbm-result-in-enter-from {
	opacity: 0;
	transform: translateY(12px);
}
.gbm-result-in-leave-to {
	opacity: 0;
	transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
	.gbm-having-card,
	.gbm-pill-fade-enter-active,
	.gbm-pill-fade-leave-active,
	.gbm-result-in-enter-active,
	.gbm-result-in-leave-active {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
}
</style>
