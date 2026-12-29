<script setup lang="ts">
import { Key, Link2, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { TableColumnSchema } from "../../../services/db";

defineProps<{
	tableName: string;
	variant: "parent" | "child" | "junction";
	keyColumns: TableColumnSchema[];
	isInFkError: boolean;
	isHighlighted: boolean;
	isDimmed: boolean;
}>();

const emit = defineEmits<{
	(e: "hover-node", tableName: string | null): void;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		:data-rv-node="tableName"
		@mouseenter="emit('hover-node', tableName)"
		@mouseleave="emit('hover-node', null)"
		class="rounded-lg border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-all duration-200"
		:class="[
			isInFkError
				? 'border-red-400 dark:border-red-700 ring-2 ring-red-500/25'
				: isHighlighted
					? 'border-emerald-500 ring-2 ring-emerald-500/25'
					: variant === 'parent'
						? 'border-emerald-200/90 dark:border-emerald-800/70'
						: variant === 'junction'
							? 'border-purple-300 dark:border-purple-700'
							: 'border-gray-200 dark:border-gray-800',
			isDimmed ? 'opacity-35' : 'opacity-100',
		]"
	>
		<div
			class="px-2.5 py-1.5 border-b flex items-center justify-between gap-1.5"
			:class="
				variant === 'parent'
					? 'bg-emerald-50/80 dark:bg-emerald-950/45 border-emerald-200/70 dark:border-emerald-800/60'
					: variant === 'junction'
						? 'bg-purple-50/90 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800/70'
						: 'bg-gray-100/80 dark:bg-gray-800/70 border-gray-200 dark:border-gray-800'
			"
		>
			<span
				class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100 truncate inline-flex items-center gap-1"
			>
				<Link2
					v-if="variant === 'junction'"
					:size="11"
					class="text-purple-500 shrink-0"
				/>
				<Table
					v-else
					:size="11"
					class="shrink-0"
					:class="
						variant === 'parent'
							? 'text-emerald-600 dark:text-emerald-400'
							: 'text-purple-500'
					"
				/>
				<span>{{ tableName }}</span>
			</span>
			<span
				class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold"
				:class="
					variant === 'parent'
						? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300'
						: variant === 'junction'
							? 'bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300'
							: 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
				"
			>
				{{
					variant === "parent"
						? t("common.parentRole")
						: variant === "junction"
							? t("common.junctionRole")
							: t("common.childRole")
				}}
			</span>
		</div>
		<div class="divide-y divide-gray-100 dark:divide-gray-800/70">
			<div
				v-for="col in keyColumns"
				:key="col.name"
				:data-rv-anchor="`${tableName}:${col.name}`"
				class="px-2.5 py-1 flex items-center justify-between gap-2 font-mono text-[10px]"
			>
				<span class="text-gray-800 dark:text-gray-200 truncate">
					{{ col.name }}
				</span>
				<div class="flex items-center gap-1">
					<span
						v-if="col.isPrimaryKey"
						class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
					>
						<Key :size="8" /> PK
					</span>
					<span
						v-if="col.isForeignKey"
						class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
					>
						<Link2 :size="8" /> FK
					</span>
				</div>
			</div>
		</div>
	</div>
</template>
