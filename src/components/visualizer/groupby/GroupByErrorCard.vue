<script setup lang="ts">
import { AlertTriangle } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { GroupByPipelineError } from "./types";

defineProps<{
	pipelineError: GroupByPipelineError;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-4 space-y-2.5 shadow-xs"
	>
		<div class="flex items-center justify-between gap-2 flex-wrap">
			<div class="flex items-center gap-2">
				<AlertTriangle
					:size="17"
					class="text-red-600 dark:text-red-400 shrink-0"
				/>
				<h4 class="text-xs font-bold text-red-800 dark:text-red-200">
					{{ pipelineError.headline }}
				</h4>
			</div>
			<div class="flex items-center gap-1.5">
				<span
					class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
				>
					{{ pipelineError.stageTitle }}
				</span>
				<span
					v-if="pipelineError.sqlState"
					class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700"
				>
					{{
						t("common.sqlState", { code: pipelineError.sqlState })
					}}
				</span>
			</div>
		</div>

		<p class="text-xs text-red-900 dark:text-red-100 leading-relaxed">
			{{ pipelineError.tip }}
		</p>

		<div
			class="px-3 py-2 rounded-lg bg-white/85 dark:bg-gray-950/70 border border-red-200 dark:border-red-900/60 font-mono text-[11px] text-red-700 dark:text-red-300 space-y-1"
		>
			<div>{{ pipelineError.rawMessage }}</div>
			<div v-if="pipelineError.detail" class="opacity-80 text-[10px]">
				{{ pipelineError.detail }}
			</div>
		</div>
	</div>
</template>
