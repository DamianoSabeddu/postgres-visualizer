<script setup lang="ts">
import { Table, Key, Link2, ArrowRight, ArrowLeft } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { ForeignKeyRelation } from "../../../services/db";
import type { JoinType } from "../../../services/ast";
import {
	formatCell,
	getSourceRowClass,
	isColForeignKey,
	isColPrimaryKey,
} from "./joinModel";
import type { RowMatchStatus, SpotlightFocus, SpotlightSets } from "./types";

const props = defineProps<{
	side: "left" | "right";
	tableName: string;
	alias?: string;
	joinColumn: string | null;
	joinType: JoinType;
	fields: string[];
	rows: Record<string, any>[];
	oppositeRowCount: number;
	statuses: RowMatchStatus[];
	foreignKeys: ForeignKeyRelation[];
	spotlightSets: SpotlightSets;
}>();

const emit = defineEmits<{
	(e: "hover-focus", focus: SpotlightFocus | null): void;
	(e: "toggle-pin", focus: SpotlightFocus): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		:data-jv-card="side"
		class="rounded-xl border border-gray-200 dark:border-gray-700/90 bg-white dark:bg-gray-900 shadow-xs overflow-hidden min-w-0"
		:class="side === 'right' ? 'md:col-start-3' : ''"
	>
		<div
			class="px-3 py-2 bg-gray-100/85 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700/80 flex items-center justify-between gap-2"
		>
			<span
				class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100 truncate"
			>
				<Table
					:size="13"
					class="shrink-0"
					:class="side === 'left' ? 'text-emerald-500' : 'text-purple-500'"
				/>
				<span>{{ tableName }}</span>
				<span
					v-if="alias"
					class="px-1.5 py-0.5 rounded text-[10px] font-semibold"
					:class="
						side === 'left'
							? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
							: 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300'
					"
				>
					AS {{ alias }}
				</span>
			</span>
			<span
				class="shrink-0 text-[10px] font-mono text-gray-400 dark:text-gray-500"
			>
				{{
					side === "left"
						? t("visualizers.join.leftSide", { count: rows.length })
						: t("visualizers.join.rightSide", {
								count: rows.length,
							})
				}}
			</span>
		</div>

		<div class="overflow-x-auto">
			<table class="w-full text-left border-collapse font-mono text-[11px]">
				<thead>
					<tr
						class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/50"
					>
						<th
							v-for="col in fields"
							:key="col"
							class="px-2.5 py-1.5 text-[10px] font-semibold whitespace-nowrap"
							:class="
								col === joinColumn
									? 'bg-emerald-100/75 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
									: 'text-gray-500 dark:text-gray-400'
							"
						>
							<span class="inline-flex items-center gap-1">
								<Key
									v-if="isColPrimaryKey(foreignKeys, tableName, col)"
									:size="9"
									class="text-amber-500 shrink-0"
								/>
								<Link2
									v-else-if="isColForeignKey(foreignKeys, tableName, col)"
									:size="9"
									class="text-purple-500 shrink-0"
								/>
								<span>{{ col }}</span>
							</span>
						</th>
						<th
							class="px-2 py-1.5 text-[10px] font-semibold text-right text-gray-400 dark:text-gray-500 whitespace-nowrap"
						>
							{{ t("common.status") }}
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-100 dark:divide-gray-800/80">
					<tr
						v-for="(row, rowIdx) in rows"
						:key="row._ctid ?? rowIdx"
						:data-jv-row="`${side}:${rowIdx}`"
						@mouseenter="emit('hover-focus', { kind: side, index: rowIdx })"
						@mouseleave="emit('hover-focus', null)"
						@click="emit('toggle-pin', { kind: side, index: rowIdx })"
						class="transition-all duration-150 cursor-pointer"
						:class="
							getSourceRowClass(
								side,
								rowIdx,
								statuses[rowIdx] ?? 'excluded',
								spotlightSets,
								joinType,
							)
						"
					>
						<td
							v-for="col in fields"
							:key="col"
							class="px-2.5 py-1.5 whitespace-nowrap"
							:class="col === joinColumn ? 'font-bold' : ''"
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
						<td class="px-2 py-1.5 text-right whitespace-nowrap">
							<span
								v-if="statuses[rowIdx] === 'excluded'"
								class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
							>
								{{ t("common.excluded") }}
							</span>
							<span
								v-else-if="statuses[rowIdx] === 'preserved-null'"
								class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-100 dark:bg-sky-900/70 text-sky-700 dark:text-sky-300"
							>
								<ArrowRight v-if="side === 'left'" :size="9" />
								<span>{{ t("common.nullValue") }}</span>
								<ArrowLeft v-if="side === 'right'" :size="9" />
							</span>
							<span
								v-else-if="statuses[rowIdx] === 'cross'"
								class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
							>
								× {{ oppositeRowCount }}
							</span>
							<span
								v-else
								class="inline-flex px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
							>
								{{ t("common.match") }}
							</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
