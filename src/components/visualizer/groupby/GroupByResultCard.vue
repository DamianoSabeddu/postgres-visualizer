<script setup lang="ts">
import {
	Table,
	ArrowUpDown,
	Scissors,
	CheckCircle2,
	XCircle,
	Filter,
	GitCommitHorizontal,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { GroupByAnalysis } from "../../../services/ast";
import { formatCellValue, getAggregatePillClass } from "./pipelineModel";
import type {
	HavingRejectedSummary,
	LabeledRow,
	SelectedLineageInfo,
} from "./types";

const props = defineProps<{
	queryResult: Record<string, any>[];
	resultColumns: string[];
	resultRowBucketSignatures: (string | null)[];
	analysis: GroupByAnalysis;
	selectedBucketSig: string | null;
	hoveredBucketSig: string | null;
	lineage: SelectedLineageInfo | null;
	havingRejectedBuckets: HavingRejectedSummary[];
	miniColumns: string[];
	highlighted?: boolean;
}>();

const emit = defineEmits<{
	(e: "select-bucket", sig: string): void;
	(e: "hover-bucket", sig: string | null): void;
}>();

const { t } = useI18n();

const activeSig = () => props.hoveredBucketSig ?? props.selectedBucketSig;

const summarizeRow = (item: LabeledRow): string => {
	const cols = props.miniColumns.slice(0, 3);
	const parts = cols
		.map((col) => {
			const val = item.row[col];
			return val === null || val === undefined
				? `${col}: NULL`
				: `${formatCellValue(val)}`;
		})
		.filter(Boolean);
	return `#${item.index + 1} · ${parts.join(" · ")}`;
};
</script>

<template>
	<div
		class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden transition-all"
		:class="
			highlighted
				? 'border-2 border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/20'
				: 'border-gray-200 dark:border-gray-800'
		"
	>
		<!-- Intestazione Risultato Query -->
		<div
			class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between gap-2 flex-wrap"
		>
			<div class="flex items-center gap-2 flex-wrap">
				<Table :size="14" class="text-emerald-600 dark:text-emerald-400 shrink-0" />
				<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
					{{ t("visualizers.groupby.resultTitlePrefix")
					}}<code class="font-mono">SELECT</code>)
				</span>
				<span
					v-if="analysis.hasDistinct"
					class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
				>
					DISTINCT
				</span>
				<span
					v-if="analysis.hasOrderBy"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300"
				>
					<ArrowUpDown :size="10" />
					ORDER BY
				</span>
				<span
					v-if="analysis.hasLimit"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
				>
					<Scissors :size="10" />
					LIMIT
				</span>
			</div>

			<div class="flex items-center gap-2">
				<span
					v-if="queryResult.length > 0"
					class="hidden sm:inline text-[11px] text-gray-500 dark:text-gray-400"
				>
					{{ t("visualizers.groupby.clickForLineage") }}
				</span>
				<span
					class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
				>
					{{ queryResult.length }}
					{{
						queryResult.length === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>
		</div>

		<!-- Tabella Reale restituita da PGlite -->
		<div
			v-if="queryResult.length === 0"
			class="px-4 py-4 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.groupby.zeroGroupsPassed") }}
			<strong class="font-mono text-gray-700 dark:text-gray-200">{{
				t("visualizers.groupby.zeroRows")
			}}</strong
			>.
		</div>

		<div v-else class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-xs">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
					>
						<th
							class="w-7 px-2 py-2 text-[10px] font-semibold text-gray-400 dark:text-gray-500"
							:aria-label="t('visualizers.groupby.selectionAria')"
						/>
						<th
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
						>
							{{ col }}
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
					<tr
						v-for="(row, rIdx) in queryResult"
						:key="rIdx"
						@mouseenter="
							emit('hover-bucket', resultRowBucketSignatures[rIdx] ?? null)
						"
						@mouseleave="emit('hover-bucket', null)"
						@click="
							resultRowBucketSignatures[rIdx] &&
								emit('select-bucket', resultRowBucketSignatures[rIdx]!)
						"
						class="transition-colors cursor-pointer"
						:class="
							activeSig() &&
							resultRowBucketSignatures[rIdx] === activeSig()
								? 'bg-emerald-100/80 dark:bg-emerald-950/55 text-emerald-950 dark:text-emerald-100 font-semibold'
								: selectedBucketSig &&
									  resultRowBucketSignatures[rIdx] !== selectedBucketSig
									? 'text-gray-600 dark:text-gray-400 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/25'
									: 'text-gray-800 dark:text-gray-200 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/25'
						"
					>
						<td class="px-2 py-2 text-center">
							<span
								class="inline-block w-2 h-2 rounded-full transition-all"
								:class="
									selectedBucketSig &&
									resultRowBucketSignatures[rIdx] === selectedBucketSig
										? 'bg-emerald-500 scale-110'
										: 'bg-gray-300 dark:bg-gray-700'
								"
							/>
						</td>
						<td
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-2 whitespace-nowrap"
						>
							<span
								v-if="row[col] === null || row[col] === undefined"
								class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
							>
								NULL
							</span>
							<span v-else>{{ formatCellValue(row[col]) }}</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<!-- Striscia Lineage: righe reali contribuenti + escluse da WHERE + pill HAVING -->
		<div
			v-if="lineage || havingRejectedBuckets.length > 0"
			class="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/75 dark:bg-gray-950/60 space-y-2"
		>
			<div
				v-if="lineage"
				class="flex flex-col gap-1.5"
			>
				<div class="flex items-center justify-between gap-2 flex-wrap">
					<div class="flex items-center gap-1.5 flex-wrap">
						<GitCommitHorizontal
							:size="13"
							class="text-emerald-600 dark:text-emerald-400 shrink-0"
						/>
						<span class="text-[11px] font-bold text-gray-700 dark:text-gray-200">
							{{ t("visualizers.groupby.rowOrigin") }}
						</span>
						<span
							class="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60"
						>
							{{ lineage.title }}
						</span>
						<span
							v-if="lineage.havingStatus === 'rejected'"
							class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
						>
							<XCircle :size="10" />
							{{ t("whiteboard.rejectedByHaving") }}
						</span>
					</div>

					<div
						v-if="lineage.aggregates.length > 0"
						class="flex items-center gap-1 flex-wrap"
					>
						<span
							v-for="(agg, idx) in lineage.aggregates"
							:key="idx"
							class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold"
							:class="getAggregatePillClass(agg.fn)"
						>
							<span class="opacity-80">{{ agg.label }}</span>
							<span>=</span>
							<span class="font-bold">{{ agg.valueText }}</span>
						</span>
					</div>
				</div>

				<!-- Righe reali che hanno contribuito al gruppo -->
				<div class="flex items-center gap-1.5 flex-wrap text-[11px]">
					<span
						class="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 shrink-0"
					>
						<CheckCircle2 :size="12" />
						<span>
							{{ lineage.contributingRows.length }}
							{{
								lineage.contributingRows.length === 1
									? t("visualizers.groupby.contributingRow")
									: t("visualizers.groupby.contributingRows")
							}}
						</span>
					</span>
					<span
						v-if="lineage.contributingRows.length === 0"
						class="text-gray-500 dark:text-gray-400 italic"
					>
						{{ t("visualizers.groupby.emptyGroup") }}
					</span>
					<span
						v-for="item in lineage.contributingRows.slice(0, 5)"
						:key="item.rowKey"
						class="px-2 py-0.5 rounded-md font-mono text-[10px] bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 border border-emerald-200/80 dark:border-emerald-800/60"
					>
						{{ summarizeRow(item) }}
					</span>
					<span
						v-if="lineage.contributingRows.length > 5"
						class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
					>
						{{
							t("visualizers.groupby.moreItems", {
								count: lineage.contributingRows.length - 5,
							})
						}}
					</span>
				</div>

				<!-- Righe della stessa categoria escluse prima da WHERE -->
				<div
					v-if="lineage.excludedSameGroupRows.length > 0"
					class="flex items-center gap-1.5 flex-wrap text-[11px]"
				>
					<span
						class="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-300 shrink-0"
					>
						<Filter :size="11" />
						<span>
							{{ lineage.excludedSameGroupRows.length }}
							{{
								lineage.excludedSameGroupRows.length === 1
									? t(
											"visualizers.groupby.excludedBeforeWhereOne",
										)
									: t(
											"visualizers.groupby.excludedBeforeWhereMany",
										)
							}}
						</span>
					</span>
					<span
						v-for="item in lineage.excludedSameGroupRows.slice(0, 4)"
						:key="item.rowKey"
						class="px-2 py-0.5 rounded-md font-mono text-[10px] bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 line-through"
					>
						{{ summarizeRow(item) }}
					</span>
					<span
						v-if="lineage.excludedSameGroupRows.length > 4"
						class="font-mono text-[10px] text-red-600 dark:text-red-400"
					>
						{{
							t("visualizers.groupby.moreItems", {
								count: lineage.excludedSameGroupRows.length - 4,
							})
						}}
					</span>
				</div>
			</div>

			<!-- Pill sintetico dei gruppi esclusi da HAVING -->
			<div
				v-if="havingRejectedBuckets.length > 0"
				class="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-gray-200/70 dark:border-gray-800/70 text-[11px]"
			>
				<span
					class="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-300 shrink-0"
				>
					<XCircle :size="12" />
					<span>{{
						t("visualizers.groupby.groupsExcludedByHaving")
					}}</span>
				</span>
				<button
					v-for="rej in havingRejectedBuckets"
					:key="rej.signature"
					type="button"
					@click="emit('select-bucket', rej.signature)"
					@mouseenter="emit('hover-bucket', rej.signature)"
					@mouseleave="emit('hover-bucket', null)"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border border-dashed border-red-300 dark:border-red-700 bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 transition-colors cursor-pointer"
					:class="
						selectedBucketSig === rej.signature
							? 'ring-2 ring-red-400/50'
							: ''
					"
				>
					<span>{{ rej.shortLabel }}</span>
					<span class="opacity-75"
						>({{ rej.rowCount }} {{ t("common.rowsShort") }})</span
					>
				</button>
			</div>
		</div>
	</div>
</template>
