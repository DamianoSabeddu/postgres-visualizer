<script setup lang="ts">
import { Table, Key, Link2, GitMerge } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { ForeignKeyRelation, TableSnapshot } from "../../../services/db";
import type { DbErrorInfo } from "../../../services/sqlErrorCatalog";
import {
	formatCell,
	getTableFields,
	isColForeignKey,
	isColPrimaryKey,
} from "./joinModel";

defineProps<{
	availableDatasetTables: string[];
	tablesData: Record<string, TableSnapshot>;
	foreignKeys: ForeignKeyRelation[];
	queryResult: Record<string, any>[];
	resultColumns: string[];
	lastError?: DbErrorInfo | null;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 space-y-1.5"
	>
		<div
			class="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300"
		>
			<GitMerge :size="15" />
			<span>{{ t("visualizers.join.emptyTitle") }}</span>
		</div>
		<p
			class="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed"
		>
			{{ t("visualizers.join.emptyIntroPrefix") }}
			<code class="font-mono font-semibold">INNER JOIN</code>,
			<code class="font-mono font-semibold">LEFT JOIN</code>,
			<code class="font-mono font-semibold">RIGHT JOIN</code>
			{{ t("visualizers.join.emptyIntroOr") }}
			<code class="font-mono font-semibold">CROSS JOIN</code>
			{{ t("visualizers.join.emptyIntroSuffix") }}
		</p>
	</div>

	<div class="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-3">
		<div
			v-for="tbl in availableDatasetTables"
			:key="tbl"
			class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
		>
			<div
				class="px-3 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
			>
				<span
					class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
				>
					<Table :size="13" class="text-emerald-500" />
					<span>{{ tbl }}</span>
				</span>
				<span class="font-mono text-[10px] text-gray-500 dark:text-gray-400">
					{{ tablesData[tbl]?.rows.length ?? 0 }}
					{{
						(tablesData[tbl]?.rows.length ?? 0) === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full text-left border-collapse font-mono text-[11px]">
					<thead>
						<tr
							class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
						>
							<th
								v-for="col in getTableFields(tablesData, tbl)"
								:key="col"
								class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
							>
								<span class="inline-flex items-center gap-1">
									<Key
										v-if="isColPrimaryKey(foreignKeys, tbl, col)"
										:size="9"
										class="text-amber-500"
									/>
									<Link2
										v-else-if="isColForeignKey(foreignKeys, tbl, col)"
										:size="9"
										class="text-purple-500"
									/>
									<span>{{ col }}</span>
								</span>
							</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
						<tr
							v-for="(row, idx) in tablesData[tbl]?.rows ?? []"
							:key="row._ctid ?? idx"
							class="text-gray-700 dark:text-gray-300"
						>
							<td
								v-for="col in getTableFields(tablesData, tbl)"
								:key="col"
								class="px-2.5 py-1 whitespace-nowrap"
							>
								<span
									:class="
										row[col] === null || row[col] === undefined
											? 'italic text-sky-600 dark:text-sky-400 font-semibold'
											: ''
									"
								>
									{{ formatCell(row[col]) }}
								</span>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
	</div>

	<!-- Mostra comunque il risultato della SELECT singola se presente -->
	<div
		v-if="queryResult.length > 0 && !lastError"
		class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
	>
		<div
			class="px-3.5 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/90 flex items-center justify-between"
		>
			<span class="text-xs font-semibold text-gray-700 dark:text-gray-200">
				{{
					t("visualizers.join.singleQueryResult", {
						count: queryResult.length,
					})
				}}
			</span>
		</div>
		<div class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-xs">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60"
					>
						<th
							v-for="col in resultColumns"
							:key="col"
							class="px-3 py-1.5 text-[10px] uppercase font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
						>
							{{ col }}
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-100 dark:divide-gray-800/80">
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
								class="italic text-sky-600 dark:text-sky-400 font-semibold"
							>
								NULL
							</span>
							<span v-else>{{ row[col] }}</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
