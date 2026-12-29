<script setup lang="ts">
import { computed } from "vue";
import { ArrowRight, Key, Link2, Minus, Plus, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	ForeignKeyRelation,
	TableSchema,
	TableSnapshot,
} from "../../../services/db";
import type { RowDiff } from "../../../store/useDbStore";
import {
	formatColumns,
	formatValue,
	getColumnFkTarget,
	getColumnSchema,
	getDiffRowClass,
	getOnDeleteBadgeClass,
	getRowCrossHighlightState,
	getTableColumns,
	isCellCrossHighlighted,
	isNullValue,
} from "./relationModel";
import type { ParentSelection, TableDiffCounts } from "./types";

const props = defineProps<{
	tableName: string;
	isParent: boolean;
	isJunction: boolean;
	roleLabel: string | null;
	outgoingFks: ForeignKeyRelation[];
	propagationEffect: ForeignKeyRelation | null;
	diffCounts: TableDiffCounts;
	tableDiffs: RowDiff[];
	rows: Record<string, any>[];
	tablesSchemas: Record<string, TableSchema>;
	tablesData: Record<string, TableSnapshot>;
	tablesDmlDiffs: Record<string, RowDiff[]>;
	foreignKeys: ForeignKeyRelation[];
	activeTable: string;
	activeParentSelection: ParentSelection | null;
	activeFkSelection: string | null;
	blockedConstraintName: string | null;
	isInFkError: boolean;
	isHighlightedByEr: boolean;
}>();

const emit = defineEmits<{
	(e: "hover-fk", constraintName: string | null): void;
	(e: "toggle-pin-fk", constraintName: string): void;
	(e: "parent-row-enter", row: Record<string, any>): void;
	(e: "parent-row-leave"): void;
	(e: "parent-row-click", row: Record<string, any>): void;
}>();

const { t } = useI18n();

const columns = computed(() =>
	getTableColumns(
		props.tableName,
		props.tablesSchemas,
		props.tablesData,
		props.tablesDmlDiffs,
	),
);

const rowHighlightState = (row: Record<string, any>) =>
	getRowCrossHighlightState(
		props.tableName,
		row,
		props.activeParentSelection,
		props.foreignKeys,
	);

const isCellHighlighted = (col: string, row: Record<string, any>) =>
	isCellCrossHighlighted(
		props.tableName,
		col,
		row,
		props.activeParentSelection,
		props.foreignKeys,
	);
</script>

<template>
	<div
		class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden flex flex-col transition-all"
		:class="
			isInFkError
				? 'border-red-400 dark:border-red-700 ring-1 ring-red-500/25'
				: isHighlightedByEr || activeParentSelection?.tableName === tableName
					? 'border-emerald-500 ring-1 ring-emerald-500/25'
					: diffCounts.hasAny
						? 'border-emerald-400 dark:border-emerald-700'
						: tableName === activeTable
							? 'border-emerald-300/80 dark:border-emerald-800/80'
							: 'border-gray-200 dark:border-gray-800'
		"
	>
		<!-- Header Tabella + Sotto-badge collegamenti FK -->
		<div
			class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex flex-col gap-1.5"
		>
			<div class="flex items-center justify-between gap-2 flex-wrap">
				<div class="flex items-center gap-2 min-w-0 flex-wrap">
					<Table
						:size="13"
						class="shrink-0"
						:class="
							isParent
								? 'text-emerald-600 dark:text-emerald-400'
								: 'text-purple-500 dark:text-purple-400'
						"
					/>
					<span
						class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
					>
						{{ tableName }}
					</span>
					<span
						v-if="roleLabel"
						class="px-1.5 py-0.5 rounded text-[9px] font-semibold"
						:class="
							isJunction
								? 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300'
								: isParent
									? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
									: 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
						"
					>
						{{ roleLabel }}
					</span>
					<span
						v-if="isParent"
						class="text-[10px] text-gray-400 dark:text-gray-500 hidden sm:inline"
					>
						{{ t("visualizers.relation.parentFilterHint") }}
					</span>
				</div>

				<div class="flex items-center gap-1.5 flex-wrap">
					<span
						v-if="propagationEffect"
						class="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border"
						:class="getOnDeleteBadgeClass(propagationEffect.onDelete)"
					>
						{{
							t("visualizers.relation.effectLabel", {
								action: propagationEffect.onDelete,
							})
						}}
					</span>

					<template v-if="diffCounts.hasAny">
						<span
							v-if="diffCounts.inserted > 0"
							class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
						>
							<Plus :size="9" />
							{{ diffCounts.inserted }}
						</span>
						<span
							v-if="diffCounts.updated > 0"
							class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
						>
							~{{ diffCounts.updated }}
						</span>
						<span
							v-if="diffCounts.deleted > 0"
							class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
						>
							<Minus :size="9" />
							{{ diffCounts.deleted }}
						</span>
					</template>

					<span class="text-[10px] font-mono text-gray-500 dark:text-gray-400">
						{{ rows.length }}
						{{ rows.length === 1 ? t("common.row") : t("common.rows") }}
					</span>
				</div>
			</div>

			<!-- Sotto-badge espliciti FK uscenti (tabelle figlie e ponte) -->
			<div v-if="outgoingFks.length > 0" class="flex flex-wrap gap-1.5">
				<button
					v-for="fk in outgoingFks"
					:key="'sub-' + fk.constraintName"
					@mouseenter="emit('hover-fk', fk.constraintName)"
					@mouseleave="emit('hover-fk', null)"
					@click="emit('toggle-pin-fk', fk.constraintName)"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] transition-colors cursor-pointer"
					:class="
						blockedConstraintName === fk.constraintName
							? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-200 border-red-300 dark:border-red-700 font-bold'
							: activeFkSelection === fk.constraintName
								? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border-emerald-400 dark:border-emerald-700 font-semibold'
								: getOnDeleteBadgeClass(fk.onDelete)
					"
				>
					<span>
						↳ {{ formatColumns(fk.sourceColumns) }} → {{ fk.targetTable }}.{{
							formatColumns(fk.targetColumns)
						}}
					</span>
					<span class="opacity-55">·</span>
					<span>1:N</span>
					<span class="opacity-55">·</span>
					<span class="font-bold">ON DELETE {{ fk.onDelete }}</span>
				</button>
			</div>
		</div>

		<!-- Tabella Dati / Diff a piena larghezza -->
		<div class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-xs">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
					>
						<th
							v-if="diffCounts.hasAny"
							class="px-3 py-2 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-semibold whitespace-nowrap"
						>
							{{ t("common.status") }}
						</th>
						<th
							v-for="col in columns"
							:key="col"
							class="px-3 py-2 text-[10px] font-semibold text-gray-600 dark:text-gray-300 whitespace-nowrap"
						>
							<div class="inline-flex items-center gap-1.5">
								<span>{{ col }}</span>
								<span
									v-if="getColumnSchema(tablesSchemas, tableName, col)?.isPrimaryKey"
									:title="t('common.pkTitle')"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
								>
									<Key :size="9" />
									PK
								</span>
								<span
									v-if="getColumnSchema(tablesSchemas, tableName, col)?.isForeignKey"
									:title="
										getColumnFkTarget(foreignKeys, tableName, col) ??
										t('common.fkTitle')
									"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
								>
									<Link2 :size="9" />
									FK
								</span>
							</div>
						</th>
					</tr>
				</thead>

				<!-- MODALITÀ DIFF LIVE MULTI-TABELLA -->
				<tbody
					v-if="diffCounts.hasAny"
					class="divide-y divide-gray-100 dark:divide-gray-800/70"
				>
					<tr
						v-for="diff in tableDiffs"
						:key="diff.ctid + '-' + diff.status"
						@mouseenter="
							diff.status !== 'deleted' && emit('parent-row-enter', diff.row)
						"
						@mouseleave="emit('parent-row-leave')"
						@click="
							diff.status !== 'deleted' && emit('parent-row-click', diff.row)
						"
						:class="[
							getDiffRowClass(diff.status),
							isParent && diff.status !== 'deleted' ? 'cursor-pointer' : '',
							rowHighlightState(diff.row) === 'source-selected'
								? 'ring-1 ring-inset ring-emerald-500'
								: rowHighlightState(diff.row) === 'child-matched'
									? 'ring-1 ring-inset ring-purple-500'
									: '',
						]"
					>
						<td class="px-3 py-2 whitespace-nowrap">
							<span
								v-if="diff.status === 'inserted'"
								class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
							>
								{{ t("common.newBadge") }}
							</span>
							<span
								v-else-if="diff.status === 'updated'"
								class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
							>
								{{ t("common.updatedBadge") }}
							</span>
							<span
								v-else-if="diff.status === 'deleted'"
								class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline inline-block"
							>
								{{ t("common.deletedBadge") }}
							</span>
							<span
								v-else
								class="text-[10px] text-gray-400 dark:text-gray-600"
							>
								·
							</span>
						</td>

						<td
							v-for="col in columns"
							:key="col"
							class="px-3 py-2 whitespace-nowrap"
						>
							<template v-if="diff.changedColumns[col]">
								<span
									class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded"
									:class="
										isNullValue(diff.changedColumns[col]?.after)
											? 'bg-sky-100 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200'
											: 'bg-amber-200/70 dark:bg-amber-900/60 text-amber-950 dark:text-amber-100'
									"
								>
									<span class="line-through opacity-70">
										{{ formatValue(diff.changedColumns[col]?.before) }}
									</span>
									<ArrowRight :size="10" />
									<span
										class="font-bold"
										:class="
											isNullValue(diff.changedColumns[col]?.after)
												? 'italic'
												: ''
										"
									>
										{{ formatValue(diff.changedColumns[col]?.after) }}
									</span>
								</span>
							</template>
							<span
								v-else
								:class="
									isNullValue(diff.row[col])
										? 'italic text-sky-600 dark:text-sky-400 font-semibold'
										: ''
								"
							>
								{{ formatValue(diff.row[col]) }}
							</span>
						</td>
					</tr>
				</tbody>

				<!-- MODALITÀ SNAPSHOT CORRENTE CON CROSS-HIGHLIGHT -->
				<tbody
					v-else-if="rows.length > 0"
					class="divide-y divide-gray-100 dark:divide-gray-800/70"
				>
					<tr
						v-for="(row, rowIdx) in rows"
						:key="row._ctid || rowIdx"
						@mouseenter="emit('parent-row-enter', row)"
						@mouseleave="emit('parent-row-leave')"
						@click="emit('parent-row-click', row)"
						class="transition-all"
						:class="[
							isParent ? 'cursor-pointer' : '',
							rowHighlightState(row) === 'source-selected'
								? 'bg-emerald-50/90 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100 font-semibold'
								: rowHighlightState(row) === 'child-matched'
									? 'bg-purple-50/85 dark:bg-purple-950/40 text-purple-950 dark:text-purple-100 font-semibold'
									: rowHighlightState(row) === 'dimmed'
										? 'opacity-35 text-gray-500 dark:text-gray-500'
										: 'hover:bg-gray-50/80 dark:hover:bg-gray-800/40 text-gray-800 dark:text-gray-200',
						]"
					>
						<td
							v-for="col in columns"
							:key="col"
							class="px-3 py-2 whitespace-nowrap"
						>
							<span
								:class="
									isCellHighlighted(col, row)
										? 'px-1.5 py-0.5 rounded bg-emerald-200/80 dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 font-bold'
										: isNullValue(row[col])
											? 'italic text-sky-600 dark:text-sky-400 font-semibold'
											: ''
								"
							>
								{{ formatValue(row[col]) }}
							</span>
						</td>
					</tr>
				</tbody>

				<!-- TABELLA VUOTA -->
				<tbody v-else>
					<tr>
						<td
							:colspan="Math.max(columns.length, 1)"
							class="px-4 py-4 text-center text-[11px] text-gray-400 dark:text-gray-500 italic"
						>
							{{ t("visualizers.relation.emptyTableRows") }}
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
