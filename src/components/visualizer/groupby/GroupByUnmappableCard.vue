<script setup lang="ts">
import { ArrowUpRight, Sparkles, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { formatCellValue } from "./formatters";

defineProps<{
	reason: {
		title: string;
		body: string;
		targetPanel: "data" | "schema";
		targetLabel: string;
	};
	queryResult: Record<string, any>[];
	resultColumns: string[];
}>();

const emit = defineEmits<{
	(e: "switch-panel", panel: "data" | "schema"): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
	>
		<div class="flex items-start gap-3">
			<div
				class="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
			>
				<Sparkles :size="16" />
			</div>
			<div class="space-y-1">
				<h4 class="text-xs font-bold text-gray-800 dark:text-gray-100">
					{{ reason.title }}
				</h4>
				<p class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
					{{ reason.body }}
				</p>
			</div>
		</div>

		<button
			type="button"
			@click="emit('switch-panel', reason.targetPanel)"
			class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shrink-0 cursor-pointer"
		>
			<span>{{ reason.targetLabel }}</span>
			<ArrowUpRight :size="13" />
		</button>
	</div>

	<!-- Tabella reale restituita da PGlite anche per query non a bucket -->
	<div
		v-if="queryResult.length > 0"
		class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
	>
		<div
			class="px-4 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 flex items-center justify-between gap-2"
		>
			<span
				class="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-200"
			>
				<Table :size="13" class="text-emerald-500" />
				<span>{{ t("visualizers.groupby.realPgliteResult") }}</span>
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
		<div class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-xs">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60"
					>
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
						class="text-gray-800 dark:text-gray-200"
					>
						<td
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-1.5 whitespace-nowrap"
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
	</div>
</template>
