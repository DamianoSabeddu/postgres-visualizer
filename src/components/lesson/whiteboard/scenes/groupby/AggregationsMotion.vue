<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ArrowRight, Crown, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	GroupByMotionMode,
	GroupByMotionSceneData,
} from "../../../../../curriculum/types";
import { useStepTimers } from "../../../../../composables/useStepTimers";
import {
	buildRowsById,
	getCategoryBadgeClass,
	getCategoryDotClass,
} from "./groupbyMotionShared";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const { t } = useI18n();

const { scheduleTimer, clearAll } = useStepTimers();

const scannedIdx = ref(-1);
const liveCountAll = ref(0);
const liveCountPromo = ref(0);
const liveNullSkipped = ref(0);
const liveMaxValue = ref<number | null>(null);
const liveMaxRowId = ref<string | null>(null);
const maxHistory = ref<string[]>([]);
const countTickSeq = ref(0);
const maxTickSeq = ref(0);
const promoTickSeq = ref(0);

const rowsById = computed(() => buildRowsById(props.scene.rows));
const leaderRow = computed(() =>
	liveMaxRowId.value ? (rowsById.value.get(liveMaxRowId.value) ?? null) : null,
);

const runMode = (mode: GroupByMotionMode) => {
	clearAll();
	const rows = props.scene.rows;

	scannedIdx.value = -1;
	liveCountAll.value = 0;
	liveCountPromo.value = 0;
	liveNullSkipped.value = 0;
	liveMaxValue.value = null;
	liveMaxRowId.value = null;
	maxHistory.value = [];

	if (mode === "agg-count") {
		if (props.reducedMotion) {
			scannedIdx.value = rows.length - 1;
			liveCountAll.value = rows.length;
			return;
		}
		const stepMs = props.direction === "back" ? 320 : 500;
		rows.forEach((_, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				liveCountAll.value = idx + 1;
				countTickSeq.value += 1;
			}, 220 + idx * stepMs);
		});
		return;
	}

	if (mode === "agg-max") {
		if (props.reducedMotion) {
			let bestVal = -Infinity;
			let bestId: string | null = null;
			const hist: string[] = [];
			for (const r of rows) {
				if (r.importo > bestVal) {
					bestVal = r.importo;
					bestId = r.id;
					hist.push(r.importoLabel);
				}
			}
			scannedIdx.value = rows.length - 1;
			liveMaxValue.value = bestVal === -Infinity ? null : bestVal;
			liveMaxRowId.value = bestId;
			maxHistory.value = hist;
			return;
		}
		const stepMs = props.direction === "back" ? 340 : 520;
		let runningMax = -Infinity;
		rows.forEach((row, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				if (row.importo > runningMax) {
					runningMax = row.importo;
					liveMaxValue.value = row.importo;
					liveMaxRowId.value = row.id;
					maxHistory.value = [...maxHistory.value, row.importoLabel];
					maxTickSeq.value += 1;
				}
			}, 220 + idx * stepMs);
		});
		return;
	}

	if (mode === "agg-null-count") {
		if (props.reducedMotion) {
			scannedIdx.value = rows.length - 1;
			liveCountAll.value = rows.length;
			liveCountPromo.value = rows.filter(
				(r) => r.codicePromo !== null,
			).length;
			liveNullSkipped.value = rows.filter(
				(r) => r.codicePromo === null,
			).length;
			return;
		}
		const stepMs = props.direction === "back" ? 340 : 520;
		let promoCount = 0;
		let nullCount = 0;
		rows.forEach((row, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				liveCountAll.value = idx + 1;
				countTickSeq.value += 1;
				if (row.codicePromo !== null) {
					promoCount += 1;
					liveCountPromo.value = promoCount;
					promoTickSeq.value += 1;
				} else {
					nullCount += 1;
					liveNullSkipped.value = nullCount;
				}
			}, 220 + idx * stepMs);
		});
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
	<div
		class="grid gap-3 items-start"
		:class="
			scene.mode === 'agg-table'
				? 'grid-cols-1'
				: 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_225px]'
		"
	>
		<!-- Tabella sorgente vendite -->
		<div
			class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
		>
			<div
				class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
			>
				<span
					class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
				>
					<Table :size="13" class="text-emerald-500 shrink-0" />
					<span>{{ scene.tableName }}</span>
				</span>
				<span
					class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
				>
					{{ scene.rows.length }}
					{{
						scene.rows.length === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>

			<div class="overflow-x-auto">
				<table
					class="w-full text-left border-collapse font-mono text-xs"
				>
					<thead>
						<tr
							class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400"
						>
							<th class="px-3 py-1.5 font-semibold w-10">#</th>
							<th class="px-3 py-1.5 font-semibold">categoria</th>
							<th class="px-3 py-1.5 font-semibold">agente</th>
							<th
								class="px-3 py-1.5 font-semibold transition-colors duration-300"
								:class="
									scene.mode === 'agg-max'
										? 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
										: ''
								"
							>
								importo
							</th>
							<th
								class="px-3 py-1.5 font-semibold transition-colors duration-300"
								:class="
									scene.mode === 'agg-null-count'
										? 'bg-sky-100/80 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300'
										: ''
								"
							>
								codice_promo
							</th>
						</tr>
					</thead>
					<tbody
						class="divide-y divide-gray-100 dark:divide-gray-800/70"
					>
						<tr
							v-for="(row, idx) in scene.rows"
							:key="row.id"
							class="gbm-scan-row"
							:class="[
								scene.mode === 'agg-count' && idx === scannedIdx
									? 'bg-emerald-100/95 dark:bg-emerald-500/25 text-slate-900 dark:text-emerald-50 font-semibold shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
									: scene.mode === 'agg-count' &&
										  idx < scannedIdx
										? 'bg-emerald-50/60 dark:bg-emerald-950/25 text-slate-800 dark:text-emerald-100/90 shadow-[inset_3px_0_0_rgba(16,185,129,0.45)]'
										: scene.mode === 'agg-max' &&
											  liveMaxRowId === row.id
											? 'bg-amber-100/95 dark:bg-amber-500/25 text-amber-950 dark:text-amber-50 font-semibold shadow-[inset_3px_0_0_#f59e0b] dark:shadow-[inset_3px_0_0_#fbbf24]'
											: scene.mode === 'agg-max' &&
												  idx === scannedIdx
												? 'bg-slate-100/90 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 shadow-[inset_3px_0_0_#64748b]'
												: scene.mode ===
															'agg-null-count' &&
													  idx <= scannedIdx &&
													  row.codicePromo !== null
													? 'bg-emerald-100/85 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
													: scene.mode ===
																'agg-null-count' &&
														  idx <= scannedIdx &&
														  row.codicePromo ===
																null
														? 'bg-slate-50/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 opacity-65 shadow-[inset_3px_0_0_#94a3b8]'
														: 'text-gray-800 dark:text-gray-200',
							]"
						>
							<td class="px-3 py-2 whitespace-nowrap">
								<span class="inline-flex items-center gap-1">
									<ArrowRight
										v-if="
											scene.mode !== 'agg-table' &&
											idx === scannedIdx
										"
										:size="11"
										class="shrink-0"
										:class="
											scene.mode === 'agg-max'
												? 'text-amber-600 dark:text-amber-400'
												: 'text-emerald-600 dark:text-emerald-400'
										"
									/>
									<span>{{ row.id }}</span>
								</span>
							</td>
							<td class="px-3 py-2 whitespace-nowrap">
								<span
									class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold"
									:class="
										getCategoryBadgeClass(row.categoria)
									"
								>
									<span
										class="w-1.5 h-1.5 rounded-full shrink-0"
										:class="
											getCategoryDotClass(row.categoria)
										"
									/>
									<span>{{ row.categoria }}</span>
								</span>
							</td>
							<td class="px-3 py-2 whitespace-nowrap">
								{{ row.agente }}
							</td>
							<td
								class="px-3 py-2 whitespace-nowrap transition-colors duration-300"
								:class="
									scene.mode === 'agg-max' &&
									liveMaxRowId === row.id
										? 'text-amber-900 dark:text-amber-200 font-bold'
										: ''
								"
							>
								<span class="inline-flex items-center gap-1.5">
									<span>{{ row.importoLabel }}</span>
									<span
										v-if="
											scene.mode === 'agg-max' &&
											liveMaxRowId === row.id
										"
										class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200/90 dark:bg-amber-800/80 text-amber-900 dark:text-amber-100"
									>
										<Crown :size="9" />
										MAX
									</span>
								</span>
							</td>
							<td class="px-3 py-2 whitespace-nowrap">
								<span
									v-if="row.codicePromo === null"
									class="inline-flex items-center gap-1.5"
								>
									<span
										class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100/90 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
									>
										NULL
									</span>
									<span
										v-if="
											scene.mode === 'agg-null-count' &&
											idx <= scannedIdx
										"
										class="text-[9px] font-sans font-semibold text-slate-500 dark:text-slate-400"
									>
										{{ t("common.skipped") }}
									</span>
								</span>
								<span
									v-else
									class="inline-flex items-center gap-1.5"
								>
									<span>{{ row.codicePromo }}</span>
									<span
										v-if="
											scene.mode === 'agg-null-count' &&
											idx <= scannedIdx
										"
										class="px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-emerald-200/80 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200"
									>
										+1
									</span>
								</span>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>

		<!-- Pannello Contatore Live (COUNT / MAX / NULL) -->
		<div
			v-if="scene.mode !== 'agg-table'"
			class="rounded-xl border bg-white/95 dark:bg-gray-900/95 shadow-xs p-3.5 space-y-3 shrink-0"
			:class="
				scene.mode === 'agg-max'
					? 'border-amber-300/80 dark:border-amber-700/70'
					: 'border-emerald-300/80 dark:border-emerald-700/70'
			"
		>
			<!-- Modalità COUNT(*) -->
			<template v-if="scene.mode === 'agg-count'">
				<div class="flex items-center justify-between gap-2">
					<span
						class="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
					>
						COUNT(*)
					</span>
					<span
						class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
					>
						{{ Math.max(0, scannedIdx + 1) }}/{{ scene.rows.length }}
					</span>
				</div>
				<div
					class="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/45 border border-emerald-200/80 dark:border-emerald-800/60 py-4 text-center"
				>
					<div
						:key="`cnt-${countTickSeq}`"
						class="gbm-tick-pop font-mono text-3xl font-extrabold text-emerald-700 dark:text-emerald-300"
					>
						{{ liveCountAll }}
					</div>
					<p
						class="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 mt-1"
					>
						{{ t("whiteboard.motion.rowsCounted") }}
					</p>
				</div>
				<p
					class="text-[11px] text-gray-600 dark:text-gray-400 leading-snug"
				>
					{{ t("whiteboard.motion.countEachRowPrefix") }}
					<strong
						class="font-mono text-emerald-700 dark:text-emerald-300"
						>+1</strong
					>
					{{ t("whiteboard.motion.countEachRowSuffix") }}
				</p>
			</template>

			<!-- Modalità MAX(importo) -->
			<template v-else-if="scene.mode === 'agg-max'">
				<div class="flex items-center justify-between gap-2">
					<span
						class="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300"
					>
						<Crown :size="12" />
						<span>MAX(importo)</span>
					</span>
					<span
						class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
					>
						{{ Math.max(0, scannedIdx + 1) }}/{{ scene.rows.length }}
					</span>
				</div>
				<div
					class="rounded-lg bg-amber-50/90 dark:bg-amber-950/45 border border-amber-200/80 dark:border-amber-800/60 py-3.5 px-2 text-center"
				>
					<div
						:key="`max-${maxTickSeq}`"
						class="gbm-tick-pop font-mono text-2xl font-extrabold text-amber-700 dark:text-amber-300"
					>
						{{
							liveMaxValue !== null
								? liveMaxValue.toFixed(2)
								: "—"
						}}
					</div>
					<p
						v-if="leaderRow"
						class="font-mono text-[10px] text-amber-800/80 dark:text-amber-200/80 mt-1"
					>
						{{
							t("whiteboard.motion.leaderLabel", {
								id: leaderRow.id,
								agent: leaderRow.agente,
							})
						}}
					</p>
				</div>
				<div
					v-if="maxHistory.length > 0"
					class="space-y-1 text-[10px] font-mono"
				>
					<span class="text-gray-400 dark:text-gray-500">{{
						t("whiteboard.motion.updatesLabel")
					}}</span>
					<div
						class="flex items-center flex-wrap gap-1 text-amber-700 dark:text-amber-300 font-semibold"
					>
						<template v-for="(val, hIdx) in maxHistory" :key="val">
							<span>{{ val }}</span>
							<ArrowRight
								v-if="hIdx < maxHistory.length - 1"
								:size="10"
								class="opacity-60"
							/>
						</template>
					</div>
				</div>
			</template>

			<!-- Modalità COUNT(*) vs COUNT(codice_promo) -->
			<template v-else-if="scene.mode === 'agg-null-count'">
				<div class="flex items-center justify-between gap-2">
					<span
						class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100"
					>
						{{ t("whiteboard.motion.nullComparisonTitle") }}
					</span>
					<span
						class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
					>
						{{ Math.max(0, scannedIdx + 1) }}/{{ scene.rows.length }}
					</span>
				</div>

				<div class="grid grid-cols-2 gap-2">
					<div
						class="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 p-2.5 text-center"
					>
						<div
							:key="`nc-all-${countTickSeq}`"
							class="gbm-tick-pop font-mono text-2xl font-extrabold text-emerald-700 dark:text-emerald-300"
						>
							{{ liveCountAll }}
						</div>
						<div
							class="font-mono text-[9px] font-semibold text-emerald-800/80 dark:text-emerald-200/80 mt-0.5"
						>
							COUNT(*)
						</div>
					</div>
					<div
						class="rounded-lg bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 p-2.5 text-center"
					>
						<div
							:key="`nc-pr-${promoTickSeq}`"
							class="gbm-tick-pop font-mono text-2xl font-extrabold text-sky-700 dark:text-sky-300"
						>
							{{ liveCountPromo }}
						</div>
						<div
							class="font-mono text-[9px] font-semibold text-sky-800/80 dark:text-sky-200/80 mt-0.5"
						>
							COUNT(promo)
						</div>
					</div>
				</div>

				<p
					class="text-[11px] text-gray-600 dark:text-gray-400 leading-snug"
				>
					{{ t("whiteboard.motion.cellsPrefix") }}
					<code class="font-mono text-sky-600 dark:text-sky-400"
						>NULL</code
					>
					{{ t("whiteboard.motion.nullCellsSkipped") }}
					<strong
						class="font-mono text-gray-900 dark:text-gray-100"
						>{{ liveNullSkipped }}</strong
					>
				</p>
			</template>
		</div>
	</div>
</template>

<style scoped>
.gbm-scan-row {
	transition:
		background-color 360ms cubic-bezier(0.22, 1, 0.36, 1),
		color 360ms cubic-bezier(0.22, 1, 0.36, 1),
		opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
		box-shadow 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes gbm-pop {
	0% {
		transform: scale(0.86);
		opacity: 0.7;
	}
	55% {
		transform: scale(1.08);
		opacity: 1;
	}
	100% {
		transform: scale(1);
		opacity: 1;
	}
}

.gbm-tick-pop {
	animation: gbm-pop 380ms cubic-bezier(0.22, 1, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
	.gbm-scan-row {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
	.gbm-tick-pop {
		animation: none !important;
	}
}
</style>
