<script setup lang="ts">
import { ArrowRight, Key, Link2, Table } from "lucide-vue-next";
import type {
	RelationGraphRow,
	RelationGraphTable,
} from "../../../../curriculum/types";

export type RelationTableCardVariant =
	| "junction-entity"
	| "junction-bridge"
	| "parent"
	| "child";

defineProps<{
	table: RelationGraphTable;
	variant: RelationTableCardVariant;
	dimmed?: boolean;
}>();

const getGraphRowClass = (status: RelationGraphRow["status"]) => {
	switch (status) {
		case "highlight":
			return "bg-emerald-50/85 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 font-semibold";
		case "updated":
			return "bg-sky-50/90 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100";
		case "deleted":
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-80 line-through";
		case "blocked":
			return "bg-red-50/90 dark:bg-red-950/50 text-red-800 dark:text-red-200 font-semibold";
		default:
			return "text-gray-700 dark:text-gray-300";
	}
};
</script>

<template>
	<div
		:data-cw-table="table.id"
		class="rounded-xl bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
		:class="[
			variant === 'junction-bridge'
				? 'w-full md:max-w-[360px] border-2 border-purple-300 dark:border-purple-700/80'
				: 'border border-gray-200 dark:border-gray-800',
			dimmed !== undefined
				? [
						'transition-opacity duration-200',
						dimmed ? 'opacity-35' : 'opacity-100',
					]
				: '',
		]"
	>
		<div
			class="px-3 py-1.5 border-b flex items-center justify-between gap-2"
			:class="
				variant === 'junction-bridge'
					? 'bg-purple-50/90 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800/70'
					: variant === 'child'
						? 'bg-gray-100/85 dark:bg-gray-800/75 border-gray-200 dark:border-gray-800'
						: 'bg-emerald-50/80 dark:bg-emerald-950/45 border-emerald-200/70 dark:border-emerald-800/60'
			"
		>
			<span
				class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold truncate"
				:class="
					variant === 'junction-bridge'
						? 'text-purple-900 dark:text-purple-200'
						: 'text-gray-800 dark:text-gray-100'
				"
			>
				<Link2
					v-if="variant === 'junction-bridge'"
					:size="12"
					class="text-purple-500 shrink-0"
				/>
				<Table
					v-else
					:size="12"
					class="shrink-0"
					:class="
						variant === 'child'
							? 'text-purple-500'
							: 'text-emerald-500'
					"
				/>
				<span>{{ table.tableName }}</span>
			</span>
			<span
				v-if="table.role"
				class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold"
				:class="
					variant === 'junction-bridge'
						? 'bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300'
						: variant === 'child'
							? 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
							: variant === 'parent'
								? 'bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
								: 'bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
				"
			>
				{{ table.role }}
			</span>
		</div>

		<div class="overflow-x-auto">
			<table
				class="w-full text-left border-collapse font-mono text-[11px]"
			>
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
					>
						<th
							v-for="col in table.columns"
							:key="col.key"
							:data-cw-anchor="`${table.id}:${col.key}`"
							class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
						>
							<span class="inline-flex items-center gap-1">
								<span>{{ col.label }}</span>
								<span
									v-if="
										col.badge === 'PK' ||
										col.badge === 'PK+FK'
									"
									class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
								>
									<Key
										v-if="variant !== 'junction-bridge'"
										:size="8"
									/>
									PK
								</span>
								<span
									v-if="
										variant !== 'junction-entity' &&
										(col.badge === 'FK' ||
											col.badge === 'PK+FK')
									"
									class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
								>
									<Link2
										v-if="variant !== 'junction-bridge'"
										:size="8"
									/>
									FK
								</span>
							</span>
						</th>
					</tr>
				</thead>
				<tbody
					class="divide-y divide-gray-100 dark:divide-gray-800/70"
				>
					<tr
						v-for="row in table.rows"
						:key="row.id"
						:class="getGraphRowClass(row.status)"
					>
						<td
							v-for="col in table.columns"
							:key="col.key"
							class="px-2.5 py-1.5 whitespace-nowrap"
						>
							<template
								v-if="
									variant === 'child' &&
									row.changedCells?.[col.key]
								"
							>
								<span
									class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-200/70 dark:bg-sky-900/70 text-sky-900 dark:text-sky-100"
								>
									<span class="line-through opacity-70">{{
										row.changedCells[col.key]?.before
									}}</span>
									<ArrowRight :size="9" />
									<span class="font-bold">{{
										row.changedCells[col.key]?.after
									}}</span>
								</span>
							</template>
							<span
								v-else-if="variant === 'child'"
								:class="
									row.cells[col.key] === 'NULL'
										? 'italic text-sky-600 dark:text-sky-400 font-semibold'
										: ''
								"
							>
								{{ row.cells[col.key] }}
							</span>
							<template v-else>
								{{ row.cells[col.key] }}
							</template>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
