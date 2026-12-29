<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ArrowDown, Key, Link2, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	JoinMatchEdge,
	JoinMatchNullIndicator,
	JoinMatchRow,
	WhiteboardScene,
} from "../../../../curriculum/types";
import {
	buildHorizontalBezier,
	computeSpreadOffset,
	useResizeRecompute,
} from "../../../../composables/useSvgCurves";

type JoinMatchSceneData = Extract<WhiteboardScene, { kind: "join-match" }>;

interface ComputedJoinMatchEdge {
	edge: JoinMatchEdge;
	d: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
}

interface ComputedJoinNullStub {
	indicator: JoinMatchNullIndicator;
	d: string;
	portX: number;
	portY: number;
	pillX: number;
	pillY: number;
}

const props = defineProps<{
	scene: JoinMatchSceneData;
	reducedMotion: boolean;
	recomputeTick: number;
}>();

const { t } = useI18n();

const joinStageRef = ref<HTMLElement | null>(null);
const computedJoinEdges = ref<ComputedJoinMatchEdge[]>([]);
const computedJoinNullStubs = ref<ComputedJoinNullStub[]>([]);

const computeJoinMatchPaths = () => {
	const container = joinStageRef.value;
	if (!container) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const leftCard = container.querySelector<HTMLElement>(
		'[data-cw-join-card="left"]',
	);
	const rightCard = container.querySelector<HTMLElement>(
		'[data-cw-join-card="right"]',
	);
	if (!leftCard || !rightCard) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const lCardRect = leftCard.getBoundingClientRect();
	const rCardRect = rightCard.getBoundingClientRect();
	if (rCardRect.left <= lCardRect.right + 20) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const portXLeft = lCardRect.right - cRect.left;
	const portXRight = rCardRect.left - cRect.left;
	const corridorMidX = (portXLeft + portXRight) / 2;

	const edges = props.scene.edges;
	const outByLeft = new Map<string, string[]>();
	const inByRight = new Map<string, string[]>();
	for (const e of edges) {
		const ll = outByLeft.get(e.leftRowId) ?? [];
		ll.push(e.id);
		outByLeft.set(e.leftRowId, ll);

		const rl = inByRight.get(e.rightRowId) ?? [];
		rl.push(e.id);
		inByRight.set(e.rightRowId, rl);
	}

	const nextEdges: ComputedJoinMatchEdge[] = [];
	for (const edge of edges) {
		const lRow = container.querySelector<HTMLElement>(
			`[data-cw-join-row="left:${edge.leftRowId}"]`,
		);
		const rRow = container.querySelector<HTMLElement>(
			`[data-cw-join-row="right:${edge.rightRowId}"]`,
		);
		if (!lRow || !rRow) continue;

		const lRect = lRow.getBoundingClientRect();
		const rRect = rRow.getBoundingClientRect();

		const baseY1 = lRect.top + lRect.height / 2 - cRect.top;
		const baseY2 = rRect.top + rRect.height / 2 - cRect.top;

		const ll = outByLeft.get(edge.leftRowId) ?? [edge.id];
		const lSpread = computeSpreadOffset(
			Math.max(ll.indexOf(edge.id), 0),
			ll.length,
			4,
		);

		const rl = inByRight.get(edge.rightRowId) ?? [edge.id];
		const rSpread = computeSpreadOffset(
			Math.max(rl.indexOf(edge.id), 0),
			rl.length,
			4,
		);

		const { forwardPath } = buildHorizontalBezier(
			portXLeft + 6,
			baseY1 + lSpread,
			portXRight - 6,
			baseY2 + rSpread,
			24,
		);

		nextEdges.push({
			edge,
			d: forwardPath,
			portX1: portXLeft,
			portY1: baseY1,
			portX2: portXRight,
			portY2: baseY2,
		});
	}

	const nextStubs: ComputedJoinNullStub[] = [];
	for (const ind of props.scene.nullIndicators ?? []) {
		const rowEl = container.querySelector<HTMLElement>(
			`[data-cw-join-row="${ind.side}:${ind.rowId}"]`,
		);
		if (!rowEl) continue;
		const rRect = rowEl.getBoundingClientRect();
		const y = rRect.top + rRect.height / 2 - cRect.top;

		if (ind.side === "left") {
			const startX = portXLeft + 6;
			const endX = Math.max(startX + 12, corridorMidX - 28);
			nextStubs.push({
				indicator: ind,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXLeft,
				portY: y,
				pillX: corridorMidX + 8,
				pillY: y,
			});
		} else {
			const startX = portXRight - 6;
			const endX = Math.min(startX - 12, corridorMidX + 28);
			nextStubs.push({
				indicator: ind,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXRight,
				portY: y,
				pillX: corridorMidX - 8,
				pillY: y,
			});
		}
	}

	computedJoinEdges.value = nextEdges;
	computedJoinNullStubs.value = nextStubs;
};

const { scheduleRecompute } = useResizeRecompute(
	joinStageRef,
	computeJoinMatchPaths,
);

watch(() => [props.scene, props.recomputeTick] as const, scheduleRecompute);

const getJoinMatchRowClass = (status?: JoinMatchRow["status"]) => {
	switch (status) {
		case "matched":
			return "bg-emerald-50/85 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100 font-semibold";
		case "preserved-null":
			return "bg-sky-50/95 dark:bg-sky-950/45 text-sky-900 dark:text-sky-100 font-semibold";
		case "cross":
			return "bg-purple-50/85 dark:bg-purple-950/35 text-purple-950 dark:text-purple-100 font-semibold";
		case "excluded":
			return "opacity-40 text-gray-500 dark:text-gray-500 bg-gray-50/70 dark:bg-gray-900/50";
		default:
			return "text-gray-700 dark:text-gray-300";
	}
};

const uniqueJoinLeftPorts = computed(() => {
	const map = new Map<string, { x: number; y: number; state: string }>();
	for (const item of computedJoinEdges.value) {
		if (!map.has(item.edge.leftRowId)) {
			map.set(item.edge.leftRowId, {
				x: item.portX1,
				y: item.portY1,
				state: item.edge.state ?? "matched",
			});
		}
	}
	return Array.from(map.entries());
});

const uniqueJoinRightPorts = computed(() => {
	const map = new Map<string, { x: number; y: number; state: string }>();
	for (const item of computedJoinEdges.value) {
		if (!map.has(item.edge.rightRowId)) {
			map.set(item.edge.rightRowId, {
				x: item.portX2,
				y: item.portY2,
				state: item.edge.state ?? "matched",
			});
		}
	}
	return Array.from(map.entries());
});

const joinSides = computed(() => [
	{ side: "left" as const, table: props.scene.leftTable },
	{ side: "right" as const, table: props.scene.rightTable },
]);
</script>

<template>
	<div class="space-y-3">
		<!-- Intestazione sintetica JOIN -->
		<div class="flex items-center justify-between gap-2 flex-wrap">
			<span
				class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70"
			>
				{{ scene.joinLabel }}
			</span>
			<span
				v-if="scene.onLabel"
				class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-white/90 dark:bg-gray-900/90 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
			>
				{{ scene.onLabel }}
			</span>
		</div>

		<!-- Stage con overflow-x-auto esterno e relative min-w-full interno -->
		<div class="overflow-x-auto">
			<div ref="joinStageRef" class="relative min-w-full">
				<div
					class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_128px_minmax(0,1fr)] items-start gap-y-4"
				>
					<template v-for="entry in joinSides" :key="entry.side">
						<!-- Corridoio centrale dedicato (128px su md+) -->
						<div
							v-if="entry.side === 'right'"
							class="hidden md:block self-stretch pointer-events-none select-none"
						/>

						<div
							:data-cw-join-card="entry.side"
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
							:class="entry.side === 'right' ? 'md:col-start-3' : ''"
						>
							<div
								class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
							>
								<span
									class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
								>
									<Table
										:size="12"
										class="shrink-0"
										:class="
											entry.side === 'left'
												? 'text-emerald-500'
												: 'text-purple-500'
										"
									/>
									<span>{{ entry.table.tableName }}</span>
									<span
										v-if="entry.table.alias"
										class="px-1 rounded text-[9px]"
										:class="
											entry.side === 'left'
												? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
												: 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300'
										"
									>
										{{ entry.table.alias }}
									</span>
								</span>
								<span
									v-if="entry.table.role"
									class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
								>
									{{ entry.table.role }}
								</span>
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
												v-for="col in entry.table.columns"
												:key="col.key"
												class="px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap"
												:class="
													col.highlight
														? 'bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
														: 'text-gray-500 dark:text-gray-400'
												"
											>
												<span class="inline-flex items-center gap-1">
													<span>{{ col.label }}</span>
													<span
														v-if="col.badge === 'PK'"
														class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
													>
														<Key :size="8" />
														PK
													</span>
													<span
														v-if="col.badge === 'FK'"
														class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
													>
														<Link2 :size="8" />
														FK
													</span>
												</span>
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<tr
											v-for="row in entry.table.rows"
											:key="row.id"
											:data-cw-join-row="`${entry.side}:${row.id}`"
											:class="getJoinMatchRowClass(row.status)"
										>
											<td
												v-for="col in entry.table.columns"
												:key="col.key"
												class="px-2.5 py-1.5 whitespace-nowrap"
											>
												<span
													:class="
														row.cells[col.key] === 'NULL'
															? 'italic text-sky-600 dark:text-sky-400 font-semibold'
															: ''
													"
												>
													{{ row.cells[col.key] }}
												</span>
											</td>
										</tr>
									</tbody>
								</table>
							</div>
						</div>
					</template>
				</div>

				<!-- Overlay SVG Archi Bezier Join (desktop md+) -->
				<svg
					v-if="
						computedJoinEdges.length > 0 ||
						computedJoinNullStubs.length > 0
					"
					class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
				>
					<defs>
						<marker
							id="cw-join-arrow-match"
							markerWidth="5"
							markerHeight="5"
							refX="4.5"
							refY="2.5"
							orient="auto"
						>
							<path
								d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
								class="fill-emerald-500 dark:fill-emerald-400"
							/>
						</marker>
						<marker
							id="cw-join-arrow-cross"
							markerWidth="5"
							markerHeight="5"
							refX="4.5"
							refY="2.5"
							orient="auto"
						>
							<path
								d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
								class="fill-purple-500 dark:fill-purple-400"
							/>
						</marker>
						<marker
							id="cw-join-arrow-null"
							markerWidth="5"
							markerHeight="5"
							refX="4.5"
							refY="2.5"
							orient="auto"
						>
							<path
								d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
								class="fill-sky-500 dark:fill-sky-400"
							/>
						</marker>
					</defs>

					<g
						v-for="item in computedJoinEdges"
						:key="item.edge.id"
						:class="
							item.edge.state === 'dimmed'
								? 'opacity-25'
								: 'opacity-100'
						"
					>
						<path
							:d="item.d"
							fill="none"
							stroke-width="2.2"
							stroke-opacity="0.22"
							:class="
								item.edge.state === 'cross'
									? 'stroke-purple-500 dark:stroke-purple-400'
									: 'stroke-emerald-500 dark:stroke-emerald-400'
							"
						/>
						<path
							:d="item.d"
							fill="none"
							stroke-width="1.8"
							:stroke-dasharray="
								item.edge.state === 'dimmed' ? undefined : '6 5'
							"
							:marker-end="
								item.edge.state === 'cross'
									? 'url(#cw-join-arrow-cross)'
									: 'url(#cw-join-arrow-match)'
							"
							:class="[
								item.edge.state === 'cross'
									? 'stroke-purple-500 dark:stroke-purple-400'
									: 'stroke-emerald-500 dark:stroke-emerald-400',
								item.edge.state !== 'dimmed' ? 'cw-edge-flow' : '',
							]"
						/>
						<circle
							v-if="
								item.edge.state !== 'dimmed' && !reducedMotion
							"
							:key="item.d"
							r="2.8"
							:class="
								item.edge.state === 'cross'
									? 'fill-purple-500 dark:fill-purple-400'
									: 'fill-emerald-500 dark:fill-emerald-400'
							"
						>
							<animateMotion
								dur="2.1s"
								repeatCount="indefinite"
								:path="item.d"
							/>
						</circle>
					</g>

					<g
						v-for="stub in computedJoinNullStubs"
						:key="`cw-null-${stub.indicator.side}-${stub.indicator.rowId}`"
					>
						<path
							:d="stub.d"
							fill="none"
							stroke-width="1.8"
							stroke-dasharray="4 4"
							marker-end="url(#cw-join-arrow-null)"
							class="stroke-sky-500 dark:stroke-sky-400"
						/>
						<circle
							:cx="stub.portX"
							:cy="stub.portY"
							r="3.5"
							stroke-width="2"
							class="fill-white dark:fill-slate-900 stroke-sky-500 dark:stroke-sky-400"
						/>
					</g>

					<circle
						v-for="[id, port] in uniqueJoinLeftPorts"
						:key="`cw-jlp-${id}`"
						:cx="port.x"
						:cy="port.y"
						r="3.5"
						stroke-width="2"
						class="fill-white dark:fill-slate-900"
						:class="
							port.state === 'cross'
								? 'stroke-purple-500 dark:stroke-purple-400'
								: 'stroke-emerald-500 dark:stroke-emerald-400'
						"
					/>
					<circle
						v-for="[id, port] in uniqueJoinRightPorts"
						:key="`cw-jrp-${id}`"
						:cx="port.x"
						:cy="port.y"
						r="3.5"
						stroke-width="2"
						class="fill-white dark:fill-slate-900"
						:class="
							port.state === 'cross'
								? 'stroke-purple-500 dark:stroke-purple-400'
								: 'stroke-emerald-500 dark:stroke-emerald-400'
						"
					/>
				</svg>

				<!-- Pill NULL centrate nel corridoio -->
				<div
					v-if="computedJoinNullStubs.length > 0"
					class="hidden md:block absolute inset-0 pointer-events-none z-20"
				>
					<span
						v-for="stub in computedJoinNullStubs"
						:key="`cw-pill-${stub.indicator.side}-${stub.indicator.rowId}`"
						:style="{
							left: `${stub.pillX}px`,
							top: `${stub.pillY}px`,
						}"
						class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border font-mono text-[9px] font-bold whitespace-nowrap shadow-xs bg-sky-50 dark:bg-sky-950/95 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700"
					>
						{{ stub.indicator.label }}
					</span>
				</div>
			</div>
		</div>

		<!-- Mini-tabella Risultato opzionale -->
		<div
			v-if="scene.outputRows && scene.outputColumns"
			class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
		>
			<div
				class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center gap-1.5"
			>
				<ArrowDown
					:size="12"
					class="text-emerald-600 dark:text-emerald-400"
				/>
				<span
					class="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-200"
				>
					{{
						scene.outputTitle || t("whiteboard.joinResultFallback")
					}}
				</span>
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
								<span
									v-if="row[col] === 'NULL'"
									class="inline-flex px-1.5 py-0.2 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
								>
									NULL
								</span>
								<span v-else>{{ row[col] }}</span>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>

		<!-- Nota informativa opzionale -->
		<p
			v-if="scene.note"
			class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
		>
			{{ scene.note }}
		</p>
	</div>
</template>

<style scoped>
@keyframes cw-dash-flow {
	from {
		stroke-dashoffset: 24;
	}
	to {
		stroke-dashoffset: 0;
	}
}

.cw-edge-flow {
	animation: cw-dash-flow 1.2s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
	.cw-edge-flow {
		animation: none;
	}
}
</style>
