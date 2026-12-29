<script setup lang="ts">
import { Calculator, CheckCircle2, Filter, XCircle } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { GroupByAnalysis } from "../../../services/ast";
import { formatCellValue, getAggregatePillClass } from "./formatters";
import type { LabeledPipelineRows } from "./bucketBuilder";
import type { BucketItem } from "./types";

defineProps<{
	analysis: GroupByAnalysis;
	buckets: BucketItem[];
	rejectedBucketsCount: number;
	activeBucketSig: string | null;
	bucketMiniColumns: string[];
	previewRowColumns: string[];
	labeledRows: LabeledPipelineRows;
}>();

const emit = defineEmits<{
	(e: "hover-bucket", sig: string | null): void;
	(e: "select-bucket", sig: string): void;
}>();

const { t } = useI18n();
</script>

<template>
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
					{{ t("visualizers.groupby.bucketsSectionTitle") }}
					<code class="font-mono">{{
						analysis.groupByColumns.length > 0
							? `GROUP BY ${analysis.groupByColumns.join(", ")}`
							: t("visualizers.groupby.wholeTable")
					}}</code>
				</span>
				<span
					v-if="analysis.hasHaving && analysis.havingSummary"
					class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800/60"
				>
					HAVING {{ analysis.havingSummary }}
				</span>
			</div>

			<div class="flex items-center gap-1.5 font-mono text-[10px]">
				<span
					class="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-semibold"
				>
					{{
						t("visualizers.groupby.nodeCounters.buckets", {
							count: buckets.length,
						})
					}}
				</span>
				<span
					v-if="analysis.hasHaving && rejectedBucketsCount > 0"
					class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
				>
					{{
						t("visualizers.groupby.excludedByHavingCount", {
							count: rejectedBucketsCount,
						})
					}}
				</span>
			</div>
		</div>

		<div class="p-3.5">
			<p
				v-if="buckets.length === 0"
				class="text-xs text-gray-500 dark:text-gray-400 text-center py-4"
			>
				{{ t("visualizers.groupby.noRowsAfterWherePrefix") }}
				<code class="font-mono">WHERE</code
				>{{ t("visualizers.groupby.noRowsAfterWhereSuffix") }}
			</p>

			<div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
				<div
					v-for="bucket in buckets"
					:key="bucket.signature"
					@mouseenter="emit('hover-bucket', bucket.signature)"
					@mouseleave="emit('hover-bucket', null)"
					@click="emit('select-bucket', bucket.signature)"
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
											? t("visualizers.groupby.rowInBucket")
											: t("visualizers.groupby.rowsInBucket")
									}}
								</span>
								<span
									v-if="bucket.excludedSameGroupRows.length > 0"
									class="text-red-600 dark:text-red-400 font-semibold"
								>
									({{ bucket.excludedSameGroupRows.length }}
									{{
										bucket.excludedSameGroupRows.length === 1
											? t(
													"visualizers.groupby.excludedByWhereOne",
												)
											: t(
													"visualizers.groupby.excludedByWhereMany",
												)
									}})
								</span>
							</div>
						</div>

						<span
							v-if="bucket.havingStatus === 'accepted'"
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
							<tbody class="divide-y divide-gray-100 dark:divide-gray-800/60">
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
												item.row[col] === null || item.row[col] === undefined
											"
											class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
										>
											NULL
										</span>
										<span v-else>{{ formatCellValue(item.row[col]) }}</span>
									</td>
								</tr>
							</tbody>
						</table>
						<p
							v-else
							class="px-2.5 py-2 text-center font-mono text-[10px] text-gray-400 dark:text-gray-500"
						>
							{{ t("visualizers.groupby.emptyGlobalGroup") }}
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
		v-if="analysis.hasWhere"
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
					{{ t("visualizers.groupby.whereSectionPrefix") }}
					<code class="font-mono">WHERE</code>
					{{ t("visualizers.groupby.whereSectionSuffix") }}
				</span>
				<span
					v-if="analysis.whereSummary"
					class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60"
				>
					{{ analysis.whereSummary }}
				</span>
			</div>

			<div class="flex items-center gap-1.5 font-mono text-[10px]">
				<span
					class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-semibold"
				>
					{{
						t("visualizers.groupby.passedCount", {
							count: labeledRows.passedRows.length,
						})
					}}
				</span>
				<span
					v-if="labeledRows.excludedRows.length > 0"
					class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold"
				>
					{{
						t("visualizers.groupby.excludedCount", {
							count: labeledRows.excludedRows.length,
						})
					}}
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
							{{ t("visualizers.groupby.whereOutcome") }}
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
								? activeBucketSig && item.bucketSignature === activeBucketSig
									? 'bg-red-100/80 dark:bg-red-950/55 text-red-800 dark:text-red-200 line-through'
									: 'bg-red-50/50 dark:bg-red-950/25 text-red-600/80 dark:text-red-400/80 line-through opacity-65'
								: activeBucketSig && item.bucketSignature === activeBucketSig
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
								{{ t("common.excludedRow") }}
							</span>
							<span
								v-else
								class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
							>
								<CheckCircle2 :size="11" />
								{{ t("common.passes") }}
							</span>
						</td>
						<td
							v-for="col in previewRowColumns"
							:key="col"
							class="px-3 py-1.5 whitespace-nowrap"
						>
							<span
								v-if="item.row[col] === null || item.row[col] === undefined"
								class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
							>
								NULL
							</span>
							<span v-else>{{ formatCellValue(item.row[col]) }}</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
