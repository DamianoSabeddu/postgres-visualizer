<script setup lang="ts">
import { Database, Trash2 } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { WhiteboardScene } from "../../../../curriculum/types";

type EmptyDbSceneData = Extract<WhiteboardScene, { kind: "empty-db" }>;

defineProps<{
	scene: EmptyDbSceneData;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center gap-2 bg-white/80 dark:bg-gray-900/80"
		:class="
			scene.droppedTableName
				? 'border-red-300 dark:border-red-800/70'
				: 'border-gray-300 dark:border-gray-700'
		"
	>
		<component
			:is="scene.droppedTableName ? Trash2 : Database"
			:size="24"
			:class="
				scene.droppedTableName
					? 'text-red-500'
					: 'text-gray-400 dark:text-gray-500'
			"
		/>
		<p
			class="font-mono text-xs font-bold text-gray-700 dark:text-gray-200"
		>
			{{ t("common.schemaWithName", { name: scene.schemaName }) }}
		</p>
		<p class="text-xs text-gray-500 dark:text-gray-400 max-w-md">
			{{ scene.message }}
		</p>
	</div>
</template>
