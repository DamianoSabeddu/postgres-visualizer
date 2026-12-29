<script setup lang="ts">
import { Sparkles } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { getOnDeleteBadgeClass } from "./relationModel";
import type { ModifiedTableSummary } from "./types";

defineProps<{
	summaries: ModifiedTableSummary[];
}>();

const { t } = useI18n();
</script>

<template>
	<div
		v-if="summaries.length > 0"
		class="shrink-0 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 space-y-2"
	>
		<div
			class="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
		>
			<Sparkles :size="13" class="shrink-0" />
			<span>{{ t("visualizers.relation.propagationTitle") }}</span>
		</div>
		<div class="flex flex-wrap gap-2">
			<div
				v-for="item in summaries"
				:key="item.tableName"
				class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-white/90 dark:bg-gray-900/90 border-gray-200 dark:border-gray-700 text-[11px] font-mono"
			>
				<span class="font-bold text-gray-800 dark:text-gray-100">
					{{ item.tableName }}
				</span>
				<span
					v-if="item.counts.inserted > 0"
					class="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]"
				>
					+{{ item.counts.inserted }}
				</span>
				<span
					v-if="item.counts.updated > 0"
					class="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-bold text-[10px]"
				>
					~{{ item.counts.updated }}
				</span>
				<span
					v-if="item.counts.deleted > 0"
					class="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 font-bold text-[10px]"
				>
					-{{ item.counts.deleted }}
				</span>
				<span
					v-if="item.propagation"
					class="px-1.5 py-0.5 rounded text-[9px] font-bold border"
					:class="getOnDeleteBadgeClass(item.propagation.onDelete)"
				>
					{{ item.propagation.onDelete }}
				</span>
			</div>
		</div>
	</div>
</template>
