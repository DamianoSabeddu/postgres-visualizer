<script setup lang="ts">
import { Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { JoinType } from "../../../services/ast";
import { getResultRowClass } from "./joinModel";
import type { SpotlightFocus, SpotlightSets } from "./types";

defineProps<{
	queryResult: Record<string, any>[];
	resultColumns: string[];
	spotlightSets: SpotlightSets;
	joinType?: JoinType;
}>();

const emit = defineEmits<{
	(e: "hover-focus", focus: SpotlightFocus | null): void;
	(e: "toggle-pin", focus: SpotlightFocus): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
	>
		<div
			class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200"
			>
				<Table :size="13" class="text-emerald-500" />
				<span>{{ t("visualizers.join.liveResultTitle") }}</span>
			</span>
			<span
				class="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
			>
				{{ queryResult.length }}
				{{
					queryResult.length === 1
						? t("common.row")
						: t("common.rows")
				}}
			</span>
		</div>

		<div v-if="queryResult.length > 0" class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-xs">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60"
					>
						<th
							class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 dark:text-gray-500 w-10"
						>
							#
						</th>
						<th
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
						>
							{{ col }}
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-100 dark:divide-gray-800/80">
					<tr
						v-for="(row, rIdx) in queryResult"
						:key="rIdx"
						@mouseenter="emit('hover-focus', { kind: 'result', index: rIdx })"
						@mouseleave="emit('hover-focus', null)"
						@click="emit('toggle-pin', { kind: 'result', index: rIdx })"
						class="transition-all duration-150 cursor-pointer"
						:class="getResultRowClass(rIdx, row, spotlightSets, joinType)"
					>
						<td class="px-3 py-1.5 text-[10px] text-gray-400 dark:text-gray-500">
							{{ rIdx + 1 }}
						</td>
						<td
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-1.5 whitespace-nowrap"
						>
							<span
								v-if="row[col] === null || row[col] === undefined"
								class="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70"
							>
								NULL
							</span>
							<span v-else>{{ row[col] }}</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<div
			v-else
			class="p-6 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.join.noRowsReturned") }}
		</div>
	</div>
</template>
