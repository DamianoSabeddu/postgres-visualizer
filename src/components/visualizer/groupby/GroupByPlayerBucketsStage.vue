<script setup lang="ts">
import { ArrowUp, CheckCircle2, XCircle } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { formatCellValue, getAggregatePillClass } from "./formatters";
import type { BucketItem, PlayerPhaseId } from "./types";

defineProps<{
	renderedPhase: PlayerPhaseId;
	buckets: BucketItem[];
	miniColumns: string[];
	queryResultCount: number;
	selectedBucketSig: string | null;
	showAggregatesInBuckets: boolean;
	showHavingInBuckets: boolean;
	revealedAggCount: number;
	evaluatedHavingCount: number;
	isFlipActive: boolean;
}>();

const emit = defineEmits<{
	(e: "select-bucket", sig: string): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div class="space-y-3" :class="isFlipActive ? 'overflow-visible' : ''">
		<!-- Banner aggancio verso la tabella Risultato in cima nella fase finale -->
		<div
			v-if="renderedPhase === 'result'"
			class="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 flex items-center justify-between gap-2 flex-wrap text-xs text-emerald-900 dark:text-emerald-100"
		>
			<span class="inline-flex items-center gap-1.5 font-semibold">
				<ArrowUp :size="13" class="text-emerald-600 dark:text-emerald-400 shrink-0" />
				<span>
					{{ t("visualizers.groupby.player.resultBannerPrefix") }}
					<strong class="font-mono">{{
						t("visualizers.groupby.player.resultBannerStrong")
					}}</strong>
					{{ t("visualizers.groupby.player.resultBannerSuffix") }}
				</span>
			</span>
			<span class="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
				{{ queryResultCount }}
				{{
					queryResultCount === 1
						? t("visualizers.groupby.player.finalRow")
						: t("visualizers.groupby.player.finalRows")
				}}
			</span>
		</div>

		<p
			v-if="buckets.length === 0"
			class="py-5 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.groupby.player.noBucketPrefix") }}
			<code class="font-mono">WHERE</code
			>{{ t("visualizers.groupby.player.noBucketSuffix") }}
		</p>

		<div
			v-else
			class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start"
			:class="isFlipActive ? 'overflow-visible' : ''"
		>
			<div
				v-for="(bucket, bIdx) in buckets"
				:key="bucket.signature"
				@click="emit('select-bucket', bucket.signature)"
				class="rounded-xl border p-3 flex flex-col gap-2 transition-all duration-300 cursor-pointer"
				:class="[
					isFlipActive ? 'overflow-visible' : 'overflow-hidden',
					showHavingInBuckets &&
					bIdx < evaluatedHavingCount &&
					bucket.havingStatus === 'rejected'
						? 'border-dashed border-2 border-red-300 dark:border-red-700 bg-red-50/45 dark:bg-red-950/25 opacity-60'
						: showHavingInBuckets &&
							  bIdx < evaluatedHavingCount &&
							  bucket.havingStatus === 'accepted'
							? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/25 ring-1 ring-emerald-400/30'
							: selectedBucketSig === bucket.signature
								? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/35 dark:bg-emerald-950/20'
								: 'border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/60',
				]"
			>
				<!-- Intestazione Bucket -->
				<div class="flex items-start justify-between gap-2 flex-wrap">
					<div class="min-w-0">
						<div
							class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 break-words"
						>
							{{ bucket.title }}
						</div>
						<div class="font-mono text-[10px] text-gray-500 dark:text-gray-400">
							{{ bucket.rows.length }}
							{{
								bucket.rows.length === 1
									? t("common.row")
									: t("common.rows")
							}}
						</div>
					</div>

					<template v-if="showHavingInBuckets">
						<span
							v-if="bIdx >= evaluatedHavingCount"
							class="px-2 py-0.5 rounded-full font-mono text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500"
						>
							{{ t("visualizers.groupby.player.checkingHaving") }}
						</span>
						<span
							v-else-if="bucket.havingStatus === 'accepted'"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0"
						>
							<CheckCircle2 :size="11" />
							{{ t("common.accepted") }}
						</span>
						<span
							v-else-if="bucket.havingStatus === 'rejected'"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 shrink-0"
						>
							<XCircle :size="11" />
							{{ t("common.rejected") }}
						</span>
					</template>
				</div>

				<!-- Righe nel Bucket (stessi data-gb-row-id per il volo FLIP) -->
				<div class="space-y-1">
					<div
						v-if="bucket.rows.length === 0"
						class="px-2.5 py-2 rounded-lg border border-dashed border-gray-200 dark:border-gray-800 font-mono text-[10px] text-gray-400 dark:text-gray-500 text-center"
					>
						{{ t("visualizers.groupby.player.zeroInputRows") }}
					</div>

					<div
						v-for="item in bucket.rows"
						:key="item.rowKey"
						:data-gb-row-id="item.rowKey"
						class="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 font-mono text-[10px] text-gray-800 dark:text-gray-200"
					>
						<span class="text-gray-400 dark:text-gray-500 shrink-0">
							#{{ item.index + 1 }}
						</span>
						<div class="flex items-center gap-2 min-w-0 flex-wrap justify-end">
							<span v-for="col in miniColumns" :key="col" class="truncate">
								<span class="text-gray-400 dark:text-gray-500 mr-0.5"
									>{{ col }}:</span
								>
								<span
									v-if="
										item.row[col] === null || item.row[col] === undefined
									"
									class="px-1 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
								>
									NULL
								</span>
								<span v-else class="font-semibold">{{
									formatCellValue(item.row[col])
								}}</span>
							</span>
						</div>
					</div>
				</div>

				<!-- Pill aggregazioni reali (Step 5: accensione sequenziale) -->
				<div
					v-if="showAggregatesInBuckets && bucket.aggregates.length > 0"
					class="pt-1.5 border-t border-gray-200/70 dark:border-gray-800/70"
				>
					<Transition name="gbl-pill-fade" mode="out-in">
						<div
							v-if="bIdx < revealedAggCount"
							key="pills"
							class="flex flex-wrap gap-1.5"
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
						<div
							v-else
							key="pending"
							class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
						>
							{{ t("visualizers.groupby.player.computingAggs") }}
						</div>
					</Transition>
				</div>
			</div>
		</div>
	</div>
</template>

<style scoped>
.gbl-flying-row {
	box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.25);
}

.gbl-pill-fade-enter-active,
.gbl-pill-fade-leave-active {
	transition:
		opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbl-pill-fade-enter-from {
	opacity: 0;
	transform: translateY(6px);
}

.gbl-pill-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
	.gbl-pill-fade-enter-active,
	.gbl-pill-fade-leave-active {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
}
</style>
