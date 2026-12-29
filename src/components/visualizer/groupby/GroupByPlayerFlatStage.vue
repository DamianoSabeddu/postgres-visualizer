<script setup lang="ts">
import { CheckCircle2, XCircle } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { formatCellValue } from "./formatters";
import type { LabeledRow, PlayerPhaseId } from "./types";

defineProps<{
	renderedPhase: PlayerPhaseId;
	allRows: LabeledRow[];
	visibleFlatColumns: string[];
	whereScannedCount: number;
	isFlipActive: boolean;
}>();

const { t } = useI18n();
</script>

<template>
	<div class="space-y-1.5" :class="isFlipActive ? 'overflow-visible' : ''">
		<div
			v-if="allRows.length === 0"
			class="py-5 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.groupby.player.sourceEmpty") }}
		</div>

		<template v-else>
			<!-- Intestazione compatta colonne -->
			<div
				class="grid gap-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-800"
				:style="{
					gridTemplateColumns: `38px repeat(${visibleFlatColumns.length}, minmax(0, 1fr)) 86px`,
				}"
			>
				<span>#</span>
				<span v-for="col in visibleFlatColumns" :key="col" class="truncate">
					{{ col }}
				</span>
				<span class="text-right">{{ t("common.status") }}</span>
			</div>

			<!-- Righe reali (con data-gb-row-id sulle righe che sopravvivono per il FLIP) -->
			<div
				v-for="(item, idx) in allRows"
				:key="item.rowKey"
				:data-gb-row-id="item.excluded ? undefined : item.rowKey"
				class="relative grid gap-2 items-center px-2.5 py-1.5 rounded-lg border font-mono text-[11px] transition-all duration-300"
				:style="{
					gridTemplateColumns: `38px repeat(${visibleFlatColumns.length}, minmax(0, 1fr)) 86px`,
				}"
				:class="[
					renderedPhase === 'where' && idx < whereScannedCount
						? item.excluded
							? 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/35 text-red-700/80 dark:text-red-300/80 line-through opacity-50 scale-[0.985]'
							: 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/25 text-gray-800 dark:text-gray-100'
						: renderedPhase === 'where' && idx === whereScannedCount
							? 'border-amber-400 dark:border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 text-gray-900 dark:text-gray-100 ring-1 ring-amber-400/40'
							: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/70 text-gray-800 dark:text-gray-200',
				]"
			>
				<span class="text-gray-400 dark:text-gray-500">#{{ idx + 1 }}</span>
				<span v-for="col in visibleFlatColumns" :key="col" class="truncate">
					<span
						v-if="item.row[col] === null || item.row[col] === undefined"
						class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
					>
						NULL
					</span>
					<span v-else>{{ formatCellValue(item.row[col]) }}</span>
				</span>
				<div class="flex justify-end no-underline">
					<span
						v-if="renderedPhase === 'from'"
						class="px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
					>
						{{ t("common.read") }}
					</span>
					<span
						v-else-if="idx >= whereScannedCount"
						class="px-1.5 py-0.5 rounded font-sans text-[10px] text-gray-400 dark:text-gray-500"
					>
						{{ t("common.queued") }}
					</span>
					<span
						v-else-if="item.excluded"
						class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
					>
						<XCircle :size="10" />
						{{ t("common.excludedRow") }}
					</span>
					<span
						v-else
						class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						<CheckCircle2 :size="10" />
						{{ t("common.passes") }}
					</span>
				</div>
			</div>
		</template>
	</div>
</template>

<style scoped>
.gbl-flying-row {
	box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.25);
}
</style>
