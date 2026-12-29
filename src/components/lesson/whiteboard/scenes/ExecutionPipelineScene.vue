<script setup lang="ts">
import {
	AlertTriangle,
	ArrowDown,
	ArrowRight,
	CheckCircle2,
	XCircle,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { WhiteboardScene } from "../../../../curriculum/types";
import type { NavDirection } from "../composables/tableFlowResolver";

type ExecutionPipelineSceneData = Extract<
	WhiteboardScene,
	{ kind: "execution-pipeline" }
>;

defineProps<{
	scene: ExecutionPipelineSceneData;
	frameIndex: number;
	direction: NavDirection;
	reducedMotion: boolean;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="ep-stage space-y-3"
		:style="{
			'--mm-dir-scale': direction === 'back' ? '0.6' : '1',
		}"
	>
		<!-- Barra compatta fasi esecuzione (permanenza DOM) -->
		<div
			v-if="scene.pipelineSteps && scene.pipelineSteps.length > 0"
			class="space-y-1.5"
		>
			<p
				class="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
			>
				{{ t("whiteboard.execOrderHeading") }}
			</p>
			<div class="overflow-x-auto pb-1">
				<div class="flex items-center gap-1.5 min-w-max py-0.5 px-0.5">
					<template
						v-for="(st, sIdx) in scene.pipelineSteps"
						:key="`${st.step}-${st.clause}`"
					>
						<div
							class="ep-stage-pill px-2 py-1 rounded-lg border flex items-center gap-1.5 font-mono text-[10px]"
							:class="
								st.status === 'blocked'
									? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 font-bold ring-2 ring-red-400/40 dark:ring-red-500/35'
									: st.status === 'highlight'
										? 'bg-emerald-600 border-emerald-600 text-white font-bold shadow-xs ring-2 ring-emerald-400/50 dark:ring-emerald-400/40 scale-[1.03]'
										: st.status === 'active'
											? 'bg-white dark:bg-gray-900 border-emerald-200 dark:border-emerald-800/70 text-gray-800 dark:text-gray-200 font-semibold'
											: 'bg-gray-100/70 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-600 opacity-50'
							"
						>
							<span
								class="inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold transition-colors duration-300"
								:class="
									st.status === 'blocked'
										? 'bg-red-600 text-white'
										: st.status === 'highlight'
											? 'bg-white text-emerald-700'
											: st.status === 'active'
												? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
												: 'bg-gray-200 dark:bg-gray-800 text-gray-500'
								"
							>
								{{ st.step }}
							</span>
							<span>{{ st.clause }}</span>
							<span
								v-if="st.badge"
								class="px-1.5 py-0.2 rounded text-[9px] transition-colors duration-300"
								:class="
									st.status === 'highlight'
										? 'bg-emerald-700/80 text-emerald-100'
										: st.status === 'blocked'
											? 'bg-red-600 text-white'
											: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
								"
							>
								{{ st.badge }}
							</span>
						</div>
						<ArrowRight
							v-if="sIdx < scene.pipelineSteps.length - 1"
							:size="11"
							class="text-gray-400 dark:text-gray-600 shrink-0"
						/>
					</template>
				</div>
			</div>
		</div>

		<!-- Griglia comparativa Ordine di Scrittura vs Ordine Reale di Esecuzione -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'ep-block'"
			mode="out-in"
		>
			<div
				v-if="scene.orderComparison && scene.orderComparison.length > 0"
				:key="`ord-${frameIndex}`"
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
				>
					<span>{{ t("whiteboard.writtenSqlCol") }}</span>
					<span>{{ t("whiteboard.execStepCol") }}</span>
				</div>
				<div class="divide-y divide-gray-100 dark:divide-gray-800/80">
					<div
						v-for="row in scene.orderComparison"
						:key="`${row.writtenOrder}-${row.clause}`"
						class="px-3 py-2 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center transition-colors duration-300"
						:class="
							row.highlight
								? 'bg-amber-50/60 dark:bg-amber-950/25'
								: ''
						"
					>
						<div class="flex items-center gap-2 min-w-0">
							<span
								class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px] font-bold text-gray-500 dark:text-gray-400 shrink-0"
							>
								#{{ row.writtenOrder }}
							</span>
							<span
								class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
							>
								{{ row.snippet }}
							</span>
						</div>
						<div
							class="flex items-center justify-between gap-2 min-w-0"
						>
							<span
								class="text-[11px] text-gray-600 dark:text-gray-300 leading-snug"
							>
								{{ row.role }}
							</span>
							<span
								class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0"
								:class="
									row.highlight
										? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
										: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
								"
							>
								{{
									t("common.stepNum", {
										step: row.execStep,
									})
								}}
							</span>
						</div>
					</div>
				</div>
			</div>
		</Transition>

		<!-- Blocco Errore SQLSTATE 42803 -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'ep-block'"
			mode="out-in"
		>
			<div
				v-if="scene.errorBlock"
				class="rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-3.5 space-y-2"
			>
				<div class="flex items-center justify-between gap-2 flex-wrap">
					<div class="flex items-center gap-2">
						<AlertTriangle
							:size="15"
							class="text-red-600 dark:text-red-400 shrink-0"
						/>
						<span
							class="font-mono text-[11px] font-bold text-red-800 dark:text-red-200"
						>
							{{ scene.errorBlock.stageLabel }}
						</span>
					</div>
					<span
						class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
					>
						{{
							t("common.sqlState", {
								code: scene.errorBlock.sqlState,
							})
						}}
					</span>
				</div>
				<p
					class="font-mono text-[11px] px-2.5 py-1.5 rounded bg-white/80 dark:bg-gray-950/60 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
				>
					{{ scene.errorBlock.title }}
				</p>
				<p class="text-xs text-red-900 dark:text-red-100 leading-relaxed">
					{{ scene.errorBlock.detail }}
				</p>
			</div>
		</Transition>

		<!-- Tabella righe ingresso / filtro WHERE o NULL -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'ep-block'"
			mode="out-in"
		>
			<div
				v-if="scene.inputStage"
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
			>
				<div
					class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 flex items-center justify-between gap-2 flex-wrap"
				>
					<span
						class="text-[11px] font-bold text-gray-800 dark:text-gray-200"
					>
						{{ scene.inputStage.title }}
					</span>
					<Transition
						:name="reducedMotion ? 'wb-none' : 'ep-badge'"
						mode="out-in"
					>
						<span
							v-if="scene.inputStage.filterBadge"
							:key="scene.inputStage.filterBadge"
							class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200"
						>
							{{ scene.inputStage.filterBadge }}
						</span>
					</Transition>
				</div>
				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-[11px]"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/40"
							>
								<th
									class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ t("common.status") }}
								</th>
								<th
									v-for="col in scene.inputStage.columns"
									:key="col"
									class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="r in scene.inputStage.rows"
								:key="r.id"
								class="ep-input-row"
								:class="
									r.status === 'excluded'
										? 'bg-red-50/75 dark:bg-red-950/35 text-red-700/85 dark:text-red-300/85 line-through opacity-65 shadow-[inset_3px_0_0_#ef4444] dark:shadow-[inset_3px_0_0_#f87171]'
										: r.status === 'kept'
											? 'bg-emerald-100/80 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
											: 'text-gray-800 dark:text-gray-200'
								"
							>
								<td class="px-2.5 py-1.5 whitespace-nowrap">
									<span
										v-if="r.status === 'excluded'"
										class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 transition-colors duration-300"
									>
										<XCircle :size="10" />
										{{
											r.badge || t("common.excludedRow")
										}}
									</span>
									<span
										v-else-if="r.status === 'kept'"
										class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-colors duration-300"
									>
										<CheckCircle2 :size="10" />
										{{ r.badge || t("common.passes") }}
									</span>
									<span
										v-else
										class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-medium bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 transition-colors duration-300"
									>
										{{ r.badge || t("common.inTable") }}
									</span>
								</td>
								<td
									v-for="col in scene.inputStage.columns"
									:key="col"
									class="px-2.5 py-1.5 whitespace-nowrap"
								>
									<span
										v-if="r.cells[col] === 'NULL'"
										class="px-1.5 py-0.2 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
									>
										NULL
									</span>
									<span v-else>{{ r.cells[col] }}</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</Transition>

		<!-- Griglia Bucket GROUP BY + Aggregazioni + HAVING -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'ep-block'"
			mode="out-in"
		>
			<div v-if="scene.bucketsStage" class="space-y-2">
				<div class="flex items-center justify-between gap-2 flex-wrap">
					<span
						class="text-[11px] font-bold text-gray-700 dark:text-gray-200"
					>
						{{ scene.bucketsStage.title }}
					</span>
					<Transition
						:name="reducedMotion ? 'wb-none' : 'ep-badge'"
						mode="out-in"
					>
						<span
							v-if="scene.bucketsStage.havingBadge"
							:key="scene.bucketsStage.havingBadge"
							class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800/60"
						>
							{{ scene.bucketsStage.havingBadge }}
						</span>
					</Transition>
				</div>

				<div
					class="grid gap-2.5"
					:class="
						scene.bucketsStage.buckets.length === 1
							? 'grid-cols-1'
							: 'grid-cols-1 md:grid-cols-2'
					"
				>
					<div
						v-for="(b, bIdx) in scene.bucketsStage.buckets"
						:key="b.id"
						class="ep-bucket-card rounded-xl border p-3 flex flex-col justify-between gap-2"
						:style="{ '--ep-stagger': `${bIdx * 75}ms` }"
						:class="
							b.status === 'rejected'
								? 'border-dashed border-2 border-red-400 dark:border-red-700 bg-red-50/55 dark:bg-red-950/30 opacity-65'
								: b.status === 'accepted'
									? 'border-emerald-400/90 dark:border-emerald-600/80 bg-emerald-50/35 dark:bg-emerald-950/20 shadow-xs'
									: 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs'
						"
					>
						<div
							class="flex items-center justify-between gap-2 flex-wrap"
						>
							<span
								class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100"
							>
								{{ b.keyLabel }}
							</span>
							<Transition
								:name="reducedMotion ? 'wb-none' : 'ep-badge'"
								mode="out-in"
							>
								<span
									v-if="b.status === 'accepted'"
									key="accepted"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
								>
									<CheckCircle2 :size="10" />
									{{ b.statusBadge || t("common.accepted") }}
								</span>
								<span
									v-else-if="b.status === 'rejected'"
									key="rejected"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
								>
									<XCircle :size="10" />
									{{
										b.statusBadge ||
										t("whiteboard.rejectedByHaving")
									}}
								</span>
							</Transition>
						</div>

						<div class="space-y-1 font-mono text-[10px]">
							<div
								v-for="r in b.rows"
								:key="r.id"
								class="px-2 py-1 rounded bg-gray-50 dark:bg-gray-950/70 border border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
							>
								<span>{{ r.text }}</span>
								<span
									v-if="r.highlightNull"
									class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 shrink-0"
								>
									NULL
								</span>
							</div>
						</div>

						<Transition
							:name="reducedMotion ? 'wb-none' : 'ep-block'"
						>
							<div
								v-if="b.aggregates.length > 0"
								class="flex flex-wrap gap-1.5 pt-1.5 border-t border-gray-100 dark:border-gray-800"
							>
								<span
									v-for="(ag, aIdx) in b.aggregates"
									:key="ag.label"
									class="ep-pill-enter inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold"
									:style="{
										'--ep-pill-stagger': `${aIdx * 65}ms`,
									}"
									:class="
										ag.accent === 'sky'
											? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60'
											: ag.accent === 'purple'
												? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60'
												: ag.accent === 'amber'
													? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
													: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
									"
								>
									<span>{{ ag.label }}</span>
									<span class="opacity-60">=</span>
									<span class="font-bold">{{ ag.value }}</span>
								</span>
							</div>
						</Transition>
					</div>
				</div>
			</div>
		</Transition>

		<!-- Mini-tabella Risultato finale opzionale -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'ep-block'"
			mode="out-in"
		>
			<div
				v-if="scene.outputRows && scene.outputColumns"
				:key="`ep-out-${scene.outputTitle || frameIndex}`"
				class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
			>
				<div
					class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2 flex-wrap"
				>
					<div class="flex items-center gap-1.5">
						<ArrowDown
							:size="12"
							class="text-emerald-600 dark:text-emerald-400"
						/>
						<span
							class="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-200"
						>
							{{ scene.outputTitle || t("common.finalResult") }}
						</span>
					</div>
					<div
						v-if="scene.outputBadges"
						class="flex items-center gap-1"
					>
						<span
							v-for="badge in scene.outputBadges"
							:key="badge"
							class="px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
						>
							{{ badge }}
						</span>
					</div>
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
									v-for="col in scene.outputColumns"
									:key="col"
									class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(row, rIdx) in scene.outputRows"
								:key="rIdx"
								class="text-gray-800 dark:text-gray-200"
							>
								<td
									v-for="col in scene.outputColumns"
									:key="col"
									class="px-2.5 py-1 whitespace-nowrap"
								>
									{{ row[col] }}
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</Transition>

		<!-- Nota informativa opzionale -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'wb-cmd-fade'"
			mode="out-in"
		>
			<p
				v-if="scene.note"
				:key="scene.note"
				class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
			>
				{{ scene.note }}
			</p>
		</Transition>
	</div>
</template>

<style scoped>
/* === ANIMAZIONI MAGIC MOVE PER SCENA 'execution-pipeline' === */
.ep-stage {
	--mm-speed: calc(var(--mm-speed-scale, 1) * var(--mm-dir-scale, 1));
}

.ep-stage-pill {
	transition:
		background-color calc(540ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(540ms * var(--mm-speed)) var(--mm-ease),
		color calc(540ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(540ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(540ms * var(--mm-speed)) var(--mm-ease),
		transform calc(540ms * var(--mm-speed)) var(--mm-ease);
}

.ep-input-row {
	transition:
		background-color calc(640ms * var(--mm-speed)) var(--mm-ease),
		color calc(640ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(640ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(640ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(640ms * var(--mm-speed)) var(--mm-ease);
}

@keyframes ep-card-in {
	from {
		opacity: 0;
		transform: translateY(10px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}

.ep-bucket-card {
	animation: ep-card-in calc(520ms * var(--mm-speed)) var(--mm-ease)
		calc(var(--ep-stagger, 0ms) * var(--mm-speed)) both;
	transition:
		background-color calc(660ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(660ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(660ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(660ms * var(--mm-speed)) var(--mm-ease),
		transform calc(660ms * var(--mm-speed)) var(--mm-ease);
}

.ep-pill-enter {
	animation: ep-card-in calc(420ms * var(--mm-speed)) var(--mm-ease)
		calc(var(--ep-pill-stagger, 0ms) * var(--mm-speed)) both;
}

.ep-block-enter-active {
	transition:
		opacity calc(460ms * var(--mm-speed)) var(--mm-ease),
		transform calc(460ms * var(--mm-speed)) var(--mm-ease);
}
.ep-block-leave-active {
	transition:
		opacity calc(240ms * var(--mm-speed)) var(--mm-ease),
		transform calc(240ms * var(--mm-speed)) var(--mm-ease);
}
.ep-block-enter-from {
	opacity: 0;
	transform: translateY(10px);
}
.ep-block-leave-to {
	opacity: 0;
	transform: translateY(-6px);
}

.ep-badge-enter-active,
.ep-badge-leave-active {
	transition:
		opacity calc(320ms * var(--mm-speed)) var(--mm-ease),
		transform calc(320ms * var(--mm-speed)) var(--mm-ease);
}
.ep-badge-enter-from,
.ep-badge-leave-to {
	opacity: 0;
	transform: translateY(3px) scale(0.96);
}

.wb-cmd-fade-enter-active,
.wb-cmd-fade-leave-active {
	transition:
		opacity calc(220ms * var(--mm-speed-scale, 1)) var(--mm-ease),
		transform calc(220ms * var(--mm-speed-scale, 1)) var(--mm-ease);
}
.wb-cmd-fade-enter-from {
	opacity: 0;
	transform: translateY(3px);
}
.wb-cmd-fade-leave-to {
	opacity: 0;
	transform: translateY(-3px);
}

@media (prefers-reduced-motion: reduce) {
	.ep-stage-pill,
	.ep-input-row,
	.ep-bucket-card,
	.ep-pill-enter,
	.ep-block-enter-active,
	.ep-block-leave-active,
	.ep-badge-enter-active,
	.ep-badge-leave-active,
	.wb-cmd-fade-enter-active,
	.wb-cmd-fade-leave-active {
		transition-duration: 0.01ms !important;
		transition-delay: 0ms !important;
		animation: none !important;
	}
}
</style>
