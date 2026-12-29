<script setup lang="ts">
import { computed, ref, toRef } from "vue";
import { ArrowDown, ArrowRight, Sparkles, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { WhiteboardFrame } from "../../../../curriculum/types";
import { useTableFlowMagicMove } from "../composables/useTableFlowMagicMove";
import type { NavDirection } from "../composables/tableFlowResolver";

const props = defineProps<{
	frames: WhiteboardFrame[];
	frameIndex: number;
	direction: NavDirection;
	reducedMotion: boolean;
	conceptGeneration: number;
}>();

const { t } = useI18n();

const rootRef = ref<HTMLElement | null>(null);

const {
	mmPhase,
	mmRenderCols,
	mmRenderRows,
	mmActiveMeta,
	mmPulseCycle,
	mmTableInlineStyle,
	getFlowRowClass,
	getColSlotStyle,
	getColSlotClass,
	getRowShellClass,
	getRowPulseClass,
	getCellPulseClass,
	getColHeaderClass,
	getCellBgClass,
} = useTableFlowMagicMove({
	frames: toRef(props, "frames"),
	frameIndex: toRef(props, "frameIndex"),
	direction: toRef(props, "direction"),
	reducedMotion: toRef(props, "reducedMotion"),
	rootRef,
});

const secondaryTransitionName = computed(() => {
	if (props.reducedMotion) return "wb-none";
	return props.direction === "back" ? "wb-slide-back" : "wb-slide-forward";
});

const secondaryOutputKey = computed(() => {
	const meta = mmActiveMeta.value;
	if (!meta || !meta.showSecondaryOutput) return "none";
	return `out:${props.conceptGeneration}:${props.frameIndex}`;
});
</script>

<template>
	<div v-if="mmActiveMeta" ref="rootRef" class="space-y-3">
		<div
			class="rounded-xl border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-colors duration-500"
			:class="
				mmActiveMeta.isProjectedResult
					? 'border-emerald-300/90 dark:border-emerald-800/80'
					: 'border-gray-200 dark:border-gray-800'
			"
		>
			<div
				class="px-3.5 py-2 border-b flex items-center justify-between gap-2 transition-colors duration-500"
				:class="
					mmActiveMeta.isProjectedResult
						? 'bg-emerald-50/85 dark:bg-emerald-950/45 border-emerald-200/80 dark:border-emerald-800/60'
						: 'bg-gray-100/80 dark:bg-gray-800/70 border-gray-200 dark:border-gray-800'
				"
			>
				<span
					class="inline-flex items-center gap-1.5 font-mono text-xs font-bold transition-colors duration-500"
					:class="
						mmActiveMeta.isProjectedResult
							? 'text-emerald-700 dark:text-emerald-300'
							: 'text-gray-800 dark:text-gray-100'
					"
				>
					<Sparkles
						v-if="mmActiveMeta.isProjectedResult"
						:size="13"
						class="text-emerald-500 shrink-0"
					/>
					<Table
						v-else
						:size="13"
						class="text-emerald-500 shrink-0"
					/>
					<span>{{ mmActiveMeta.headerTitle }}</span>
				</span>
				<span
					class="font-mono text-[10px] shrink-0 transition-colors duration-500"
					:class="
						mmActiveMeta.isProjectedResult
							? 'text-emerald-600/90 dark:text-emerald-400/90'
							: 'text-gray-500 dark:text-gray-400'
					"
				>
					{{ mmActiveMeta.rows.length }}
					{{
						mmActiveMeta.rows.length === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>

			<div class="overflow-x-auto">
				<div
					class="mm-table w-full font-mono text-xs"
					:class="[
						mmPhase === 'prepare'
							? 'mm-phase-prepare'
							: mmPhase === 'active'
								? 'mm-phase-active'
								: 'mm-phase-idle',
					]"
					:style="mmTableInlineStyle"
					role="table"
					:aria-label="mmActiveMeta.headerTitle"
				>
					<!-- Header Flex -->
					<div
						class="mm-thead flex w-full border-l-[3px] border-l-transparent border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900"
						role="rowgroup"
					>
						<div
							v-for="col in mmRenderCols"
							:key="col.key"
							role="columnheader"
							class="mm-col-slot"
							:class="[
								getColSlotClass(col),
								getColHeaderClass(col),
							]"
							:style="getColSlotStyle(col)"
						>
							<div
								class="mm-col-inner px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5"
								:title="col.infoTooltip"
							>
								<span
									v-if="col.highlight === 'filtered'"
									class="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400 shrink-0"
								/>
								<span
									class="truncate"
									:class="
										col.isInfo && col.infoTooltip
											? 'underline decoration-dotted underline-offset-2 cursor-help'
											: ''
									"
								>{{ col.label }}</span>
								<span
									v-if="col.highlight === 'filtered'"
									class="px-1 py-0.2 rounded text-[8px] font-bold tracking-normal bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 shrink-0"
								>
									WHERE
								</span>
								<span
									v-else-if="col.highlight === 'added'"
									class="text-[9px] shrink-0"
								>+</span>
							</div>
						</div>
					</div>

					<!-- Body Grid/Flex -->
					<div class="mm-tbody" role="rowgroup">
						<div
							v-for="row in mmRenderRows"
							:key="row.key"
							role="row"
							class="mm-row-shell"
							:class="getRowShellClass(row)"
						>
							<div class="mm-row-clip">
								<div
									class="mm-row-content flex w-full items-stretch border-l-[3px] border-b"
									:class="[
										getFlowRowClass(row.data.status),
										getRowPulseClass(row),
									]"
									:data-pulse-cycle="mmPulseCycle"
								>
									<div
										v-for="col in mmRenderCols"
										:key="col.key"
										role="cell"
										class="mm-col-slot"
										:class="[
											getColSlotClass(col),
											getCellBgClass(row.data, col),
											getCellPulseClass(row, col.key),
										]"
										:style="getColSlotStyle(col)"
									>
										<!-- Colonna sintetica Info (ctid + badge DML) -->
										<div
											v-if="col.isInfo"
											class="mm-col-inner px-3 py-2 text-[10px] h-full flex flex-col justify-center gap-0.5"
										>
											<span
												v-if="row.data.status === 'inserted'"
												class="w-fit px-1.5 py-0.5 rounded font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
											>
												{{ t("common.insertedTag") }}
											</span>
											<span
												v-else-if="row.data.status === 'updated'"
												class="w-fit px-1.5 py-0.5 rounded font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
											>
												{{ t("common.updatedTag") }}
											</span>
											<span
												v-else-if="row.data.status === 'deleted'"
												class="w-fit px-1.5 py-0.5 rounded font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
											>
												{{ t("common.deletedTag") }}
											</span>
											<span
												v-if="row.data.prevCtid && row.data.ctid"
												class="text-[9px] text-amber-600 dark:text-amber-400"
											>
												ctid {{ row.data.prevCtid }} → {{ row.data.ctid }}
											</span>
											<span
												v-else-if="row.data.ctid"
												class="text-[9px]"
												:class="
													row.data.status === 'matched'
														? 'text-emerald-700/75 dark:text-emerald-300/75'
														: 'text-gray-400 dark:text-gray-500'
												"
											>
												ctid {{ row.data.ctid }}
											</span>
										</div>

										<!-- Cella dati -->
										<div
											v-else
											class="mm-col-inner px-3 py-2 h-full flex items-center"
										>
											<span
												class="inline-flex items-center min-w-0 truncate transition-opacity duration-500"
												:class="
													col.highlight === 'dimmed'
														? 'opacity-40'
														: 'opacity-100'
												"
											>
												<template
													v-if="row.data.changedCells?.[col.key]"
												>
													<span
														class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60"
													>
														<span class="line-through opacity-70">{{
															row.data.changedCells[col.key]?.before
														}}</span>
														<ArrowRight :size="10" class="shrink-0" />
														<span class="font-bold">{{
															row.data.changedCells[col.key]?.after
														}}</span>
													</span>
												</template>
												<span
													v-else
													:class="
														row.data.cells[col.key] === 'NULL'
															? 'italic text-gray-400 dark:text-gray-500'
															: ''
													"
												>
													{{ row.data.cells[col.key] }}
												</span>
											</span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- Nota informativa opzionale -->
		<Transition
			:name="reducedMotion ? 'wb-none' : 'wb-cmd-fade'"
			mode="out-in"
		>
			<p
				v-if="mmActiveMeta.note"
				:key="mmActiveMeta.note"
				class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
			>
				{{ mmActiveMeta.note }}
			</p>
		</Transition>

		<!-- Output Proiezione / RETURNING / ORDER BY / LIMIT opzionale -->
		<Transition :name="secondaryTransitionName" mode="out-in">
			<div
				v-if="
					mmActiveMeta.showSecondaryOutput &&
					mmActiveMeta.outputColumns &&
					mmActiveMeta.outputRows
				"
				:key="secondaryOutputKey"
				class="space-y-3"
			>
				<div class="flex justify-center">
					<ArrowDown :size="16" class="text-emerald-500" />
				</div>
				<div
					class="rounded-xl border border-emerald-300/80 dark:border-emerald-800/70 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
				>
					<div
						class="px-3.5 py-2 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
					>
						<Sparkles :size="13" />
						<span>{{
							mmActiveMeta.outputTitle || t("common.result")
						}}</span>
					</div>
					<div class="overflow-x-auto">
						<table
							class="w-full text-left border-collapse font-mono text-xs"
						>
							<thead>
								<tr
									class="border-b border-gray-200 dark:border-gray-800"
								>
									<th
										v-for="col in mmActiveMeta.outputColumns"
										:key="col"
										class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-semibold"
									>
										{{ col }}
									</th>
								</tr>
							</thead>
							<tbody
								class="divide-y divide-gray-100 dark:divide-gray-800/70"
							>
								<tr
									v-for="(r, idx) in mmActiveMeta.outputRows"
									:key="idx"
								>
									<td
										v-for="col in mmActiveMeta.outputColumns"
										:key="col"
										class="px-3 py-2 text-gray-800 dark:text-gray-100"
									>
										<span
											:class="
												r[col] === 'NULL'
													? 'italic text-gray-400 dark:text-gray-500'
													: ''
											"
										>
											{{ r[col] }}
										</span>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</Transition>
	</div>
</template>

<style scoped>
/* === MOTORE GRID + FLEX PER SCENA 'table-flow' (MAGIC MOVE) === */
.mm-table {
	--mm-speed: calc(var(--mm-speed-scale, 1) * var(--mm-dir-scale, 1));
}

.mm-row-shell {
	display: grid;
	grid-template-rows: 1fr;
}

.mm-row-clip {
	overflow: hidden;
	min-height: 0;
	opacity: 1;
}

.mm-row-collapsed {
	grid-template-rows: 0fr;
}

.mm-row-collapsed > .mm-row-clip {
	opacity: 0;
}

.mm-row-expanded {
	grid-template-rows: 1fr;
}

.mm-row-expanded > .mm-row-clip {
	opacity: 1;
}

.mm-row-exiting {
	transition: grid-template-rows
		calc(var(--mm-row-exit-collapse-dur) * var(--mm-speed)) var(--mm-ease)
		calc(var(--mm-row-exit-collapse-delay) * var(--mm-speed));
}

.mm-row-exiting > .mm-row-clip {
	transition: opacity calc(var(--mm-row-exit-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-row-exit-fade-delay) * var(--mm-speed));
}

.mm-row-entering {
	transition: grid-template-rows
		calc(var(--mm-row-enter-expand-dur) * var(--mm-speed)) var(--mm-ease)
		calc(var(--mm-row-enter-expand-delay) * var(--mm-speed));
}

.mm-row-entering > .mm-row-clip {
	transition: opacity calc(var(--mm-row-enter-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-row-enter-fade-delay) * var(--mm-speed));
}

.mm-row-content {
	transition:
		background-color calc(800ms * var(--mm-speed)) var(--mm-ease),
		color calc(800ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(800ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(800ms * var(--mm-speed)) var(--mm-ease);
}

.mm-tbody > .mm-row-shell:last-child .mm-row-content {
	border-bottom-color: transparent;
}

.mm-col-slot {
	flex-grow: 0;
	flex-shrink: 0;
	min-width: 0;
	padding: 0;
	border: 0;
	overflow: hidden;
	box-sizing: border-box;
}

.mm-col-inner {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	opacity: 1;
}

.mm-col-collapsed > .mm-col-inner {
	opacity: 0;
}

.mm-col-expanded > .mm-col-inner {
	opacity: 1;
}

.mm-col-exiting {
	transition:
		flex-basis calc(var(--mm-col-exit-collapse-dur) * var(--mm-speed))
			var(--mm-ease)
			calc(var(--mm-col-exit-collapse-delay) * var(--mm-speed)),
		background-color calc(750ms * var(--mm-speed)) var(--mm-ease),
		color calc(750ms * var(--mm-speed)) var(--mm-ease);
}

.mm-col-exiting > .mm-col-inner {
	transition: opacity calc(var(--mm-col-exit-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-col-exit-fade-delay) * var(--mm-speed));
}

.mm-col-entering {
	transition:
		flex-basis calc(var(--mm-col-enter-expand-dur) * var(--mm-speed))
			var(--mm-ease)
			calc(var(--mm-col-enter-expand-delay) * var(--mm-speed)),
		background-color calc(750ms * var(--mm-speed)) var(--mm-ease),
		color calc(750ms * var(--mm-speed)) var(--mm-ease);
}

.mm-col-entering > .mm-col-inner {
	transition: opacity calc(var(--mm-col-enter-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-col-enter-fade-delay) * var(--mm-speed));
}

.mm-col-staying {
	transition:
		flex-basis calc(var(--mm-col-stay-dur) * var(--mm-speed)) var(--mm-ease)
			calc(var(--mm-col-stay-delay) * var(--mm-speed)),
		background-color calc(780ms * var(--mm-speed)) var(--mm-ease),
		color calc(780ms * var(--mm-speed)) var(--mm-ease);
}

/* Fase prepare: disattiva le transizioni durante il paint iniziale (0fr / 0%) */
.mm-phase-prepare .mm-row-shell,
.mm-phase-prepare .mm-row-clip,
.mm-phase-prepare .mm-col-slot,
.mm-phase-prepare .mm-col-inner {
	transition: none !important;
}

/* === IMPULSI CROMATICI MORBIDI SU CAMBIO STATO / CELLA (~850ms) === */
@keyframes mm-pulse-emerald {
	0% {
		box-shadow: inset 0 0 0 0 rgba(16, 185, 129, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(16, 185, 129, 0.45);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(16, 185, 129, 0);
	}
}

@keyframes mm-pulse-amber {
	0% {
		box-shadow: inset 0 0 0 0 rgba(245, 158, 11, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(245, 158, 11, 0.52);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(245, 158, 11, 0);
	}
}

@keyframes mm-pulse-red {
	0% {
		box-shadow: inset 0 0 0 0 rgba(239, 68, 68, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(239, 68, 68, 0.48);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(239, 68, 68, 0);
	}
}

.mm-pulse-emerald,
.mm-cell-pulse-emerald {
	animation: mm-pulse-emerald calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-pulse-amber,
.mm-cell-pulse-amber {
	animation: mm-pulse-amber calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-pulse-red,
.mm-cell-pulse-red {
	animation: mm-pulse-red calc(850ms * var(--mm-speed)) var(--mm-ease);
}

/* === TRANSIZIONI LOCALI (nota e output secondario) === */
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

.wb-slide-forward-leave-active {
	transition:
		opacity calc(240ms * var(--mm-speed-scale, 1)) var(--mm-ease),
		transform calc(240ms * var(--mm-speed-scale, 1)) var(--mm-ease);
}
.wb-slide-forward-enter-active {
	transition:
		opacity calc(360ms * var(--mm-speed-scale, 1)) var(--mm-ease),
		transform calc(360ms * var(--mm-speed-scale, 1)) var(--mm-ease);
}
.wb-slide-forward-enter-from {
	opacity: 0;
	transform: translateX(18px);
}
.wb-slide-forward-leave-to {
	opacity: 0;
	transform: translateX(-14px);
}

.wb-slide-back-leave-active {
	transition:
		opacity calc(144ms * var(--mm-speed-scale, 1)) var(--mm-ease),
		transform calc(144ms * var(--mm-speed-scale, 1)) var(--mm-ease);
}
.wb-slide-back-enter-active {
	transition:
		opacity calc(216ms * var(--mm-speed-scale, 1)) var(--mm-ease),
		transform calc(216ms * var(--mm-speed-scale, 1)) var(--mm-ease);
}
.wb-slide-back-enter-from {
	opacity: 0;
	transform: translateX(-18px);
}
.wb-slide-back-leave-to {
	opacity: 0;
	transform: translateX(14px);
}

@media (prefers-reduced-motion: reduce) {
	.mm-row-shell,
	.mm-row-clip,
	.mm-row-content,
	.mm-col-slot,
	.mm-col-inner,
	.mm-pulse-emerald,
	.mm-pulse-amber,
	.mm-pulse-red,
	.mm-cell-pulse-emerald,
	.mm-cell-pulse-amber,
	.mm-cell-pulse-red,
	.wb-cmd-fade-enter-active,
	.wb-cmd-fade-leave-active,
	.wb-slide-forward-enter-active,
	.wb-slide-forward-leave-active,
	.wb-slide-back-enter-active,
	.wb-slide-back-leave-active {
		transition-duration: 0.01ms !important;
		transition-delay: 0ms !important;
		animation: none !important;
	}
}
</style>
