<script setup lang="ts">
import { ArrowDown, ShieldAlert, ShieldCheck } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { WhiteboardScene } from "../../../../curriculum/types";

type ConstraintGateSceneData = Extract<
	WhiteboardScene,
	{ kind: "constraint-gate" }
>;

defineProps<{
	scene: ConstraintGateSceneData;
}>();

const { t } = useI18n();
</script>

<template>
	<div class="space-y-3">
		<!-- Riga in ingresso -->
		<div
			class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-3"
		>
			<p
				class="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 mb-2"
			>
				{{ t("whiteboard.incomingRow") }}
			</p>
			<div class="flex flex-wrap gap-2">
				<div
					v-for="item in scene.incomingValues"
					:key="item.col"
					class="px-2.5 py-1 rounded-lg border font-mono text-xs flex items-center gap-1.5"
					:class="
						item.highlight === 'error'
							? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 font-bold'
							: item.highlight === 'auto'
								? 'bg-sky-50 dark:bg-sky-950/50 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-semibold'
								: item.highlight === 'ok'
									? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
									: 'bg-gray-50 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
					"
				>
					<span class="text-[10px] opacity-70">{{ item.col }}:</span>
					<span>{{ item.val }}</span>
				</div>
			</div>
		</div>

		<!-- Scudo di controllo PostgreSQL -->
		<div class="flex justify-center">
			<ArrowDown
				:size="15"
				:class="
					scene.verdict === 'pass'
						? 'text-emerald-500'
						: 'text-red-500'
				"
			/>
		</div>

		<div
			class="rounded-xl border px-4 py-3 flex items-start gap-3"
			:class="
				scene.verdict === 'pass'
					? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
					: 'bg-red-50/90 dark:bg-red-950/45 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200'
			"
		>
			<component
				:is="scene.verdict === 'pass' ? ShieldCheck : ShieldAlert"
				:size="18"
				class="shrink-0 mt-0.5"
				:class="
					scene.verdict === 'pass'
						? 'text-emerald-600 dark:text-emerald-400'
						: 'text-red-600 dark:text-red-400'
				"
			/>
			<div class="space-y-0.5 text-xs">
				<div
					class="flex items-center gap-2 flex-wrap font-mono font-bold"
				>
					<span>{{ scene.ruleLabel }}</span>
					<span
						class="px-1.5 py-0.5 rounded text-[10px]"
						:class="
							scene.verdict === 'pass'
								? 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
								: 'bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200'
						"
					>
						{{
							scene.verdict === "pass"
								? t("common.approved")
								: t("whiteboard.blockedWithSqlState", {
										code: scene.sqlState || "",
									})
						}}
					</span>
				</div>
				<p class="text-xs opacity-90">
					{{ scene.reason }}
				</p>
			</div>
		</div>

		<!-- Stato Tabella risultante -->
		<div
			class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 overflow-hidden"
		>
			<div
				class="px-3.5 py-1.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between text-[11px] font-mono"
			>
				<span class="font-bold text-gray-700 dark:text-gray-200">
					{{
						t("whiteboard.tableHeading", {
							name: scene.tableName,
						})
					}}
				</span>
				<span class="text-gray-400 dark:text-gray-500">
					{{ scene.existingRows.length }}
					{{
						scene.existingRows.length === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>

			<div v-if="scene.existingRows.length > 0" class="overflow-x-auto">
				<table
					class="w-full text-left border-collapse font-mono text-xs"
				>
					<thead>
						<tr
							class="border-b border-gray-200 dark:border-gray-800"
						>
							<th
								v-for="col in scene.existingColumns"
								:key="col"
								class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold"
							>
								{{ col }}
							</th>
						</tr>
					</thead>
					<tbody
						class="divide-y divide-gray-100 dark:divide-gray-800/70"
					>
						<tr
							v-for="(r, idx) in scene.existingRows"
							:key="idx"
							:class="
								r.highlight === 'inserted'
									? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold'
									: r.highlight === 'conflict'
										? 'bg-red-50/80 dark:bg-red-950/40 text-red-800 dark:text-red-200'
										: 'text-gray-700 dark:text-gray-300'
							"
						>
							<td
								v-for="col in scene.existingColumns"
								:key="col"
								class="px-3 py-2 whitespace-nowrap"
							>
								{{ r.cells[col] }}
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			<div
				v-else
				class="px-4 py-3 text-center font-mono text-[11px] text-gray-400 dark:text-gray-500"
			>
				{{ t("whiteboard.tableStillEmpty") }}
			</div>
		</div>
	</div>
</template>
