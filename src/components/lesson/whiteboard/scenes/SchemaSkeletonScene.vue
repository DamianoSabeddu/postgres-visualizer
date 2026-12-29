<script setup lang="ts">
import { Key, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { SkeletonCol, WhiteboardScene } from "../../../../curriculum/types";

type SchemaSkeletonSceneData = Extract<
	WhiteboardScene,
	{ kind: "schema-skeleton" }
>;

defineProps<{
	scene: SchemaSkeletonSceneData;
}>();

const { t } = useI18n();

const getSkeletonCardClass = (status: SkeletonCol["status"]) => {
	switch (status) {
		case "added":
			return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-600";
		case "dropped":
			return "bg-red-50 dark:bg-red-950/40 border-red-400 dark:border-red-700 opacity-75 line-through";
		case "modified":
			return "bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-600";
		default:
			return "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700";
	}
};
</script>

<template>
	<div
		class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
	>
		<div
			class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
		>
			<span
				class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
			>
				<Table :size="13" class="text-emerald-500" />
				public.{{ scene.tableName }}
			</span>
			<span
				class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
			>
				{{
					t("whiteboard.activeColumns", {
						count: scene.columns.filter(
							(c) => c.status !== "dropped",
						).length,
					})
				}}
			</span>
		</div>

		<div class="p-3.5 overflow-x-auto">
			<div class="flex items-stretch gap-2 min-w-max">
				<div
					v-for="col in scene.columns"
					:key="col.name"
					class="min-w-[118px] flex-1 rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-all"
					:class="getSkeletonCardClass(col.status)"
				>
					<div class="space-y-1">
						<div
							class="flex items-center justify-between gap-1.5"
						>
							<span
								class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 inline-flex items-center gap-1"
							>
								<Key
									v-if="col.isPk"
									:size="11"
									class="text-amber-500 shrink-0"
								/>
								<span>{{ col.name }}</span>
							</span>
							<span
								v-if="col.status === 'added'"
								class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
							>
								{{ t("common.newBadge") }}
							</span>
							<span
								v-else-if="col.status === 'dropped'"
								class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
							>
								{{ t("common.removedBadge") }}
							</span>
						</div>
						<div
							class="font-mono text-[10px] text-sky-600 dark:text-sky-400"
						>
							{{ col.type }}
						</div>
					</div>
					<div
						class="pt-1.5 border-t border-dashed border-gray-200 dark:border-gray-700 font-mono text-[10px] text-gray-400 dark:text-gray-500"
					>
						{{
							col.placeholder ||
							t("common.valuePlaceholderEllipsis")
						}}
					</div>
				</div>
			</div>
		</div>
	</div>
</template>
