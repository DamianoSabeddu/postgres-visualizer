<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Link2 } from "lucide-vue-next";
import type {
	RelationGraphEdge,
	RelationGraphEdgeState,
	RelationGraphTable,
	WhiteboardScene,
} from "../../../../curriculum/types";
import {
	buildHorizontalBezier,
	buildVerticalBezier,
	computeSpreadOffset,
	useResizeRecompute,
} from "../../../../composables/useSvgCurves";
import RelationTableCard from "./RelationTableCard.vue";

type RelationGraphSceneData = Extract<
	WhiteboardScene,
	{ kind: "relation-graph" }
>;

interface ComputedGraphEdge {
	edge: RelationGraphEdge;
	d: string;
	flowPath: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
	labelX: number;
	labelY: number;
	fkCardX: number;
	fkCardY: number;
	isReverseFlow: boolean;
	dimmed: boolean;
}

interface UniquePkPort {
	key: string;
	x: number;
	y: number;
	cardX: number;
	cardY: number;
	state: RelationGraphEdgeState;
	dimmed: boolean;
}

const props = defineProps<{
	scene: RelationGraphSceneData;
	reducedMotion: boolean;
	recomputeTick: number;
}>();

const graphContainerRef = ref<HTMLElement | null>(null);
const computedEdges = ref<ComputedGraphEdge[]>([]);
const uniquePkPorts = ref<UniquePkPort[]>([]);

const graphSpotlightInfo = computed(() => {
	const edges = props.scene.edges;
	const blockedEdges = edges.filter((e) => e.state === "blocked");
	if (blockedEdges.length > 0) {
		const activeEdgeIds = new Set(blockedEdges.map((e) => e.id));
		const activeTableIds = new Set<string>();
		for (const e of blockedEdges) {
			activeTableIds.add(e.fromTableId);
			activeTableIds.add(e.toTableId);
		}
		return { active: true, activeEdgeIds, activeTableIds };
	}

	const propEdges = edges.filter(
		(e) =>
			e.state === "cascade" ||
			e.state === "set-null" ||
			e.state === "set-default",
	);
	if (propEdges.length > 0 && propEdges.length < edges.length) {
		const activeEdgeIds = new Set(propEdges.map((e) => e.id));
		const activeTableIds = new Set<string>();
		for (const e of propEdges) {
			activeTableIds.add(e.fromTableId);
			activeTableIds.add(e.toTableId);
		}
		return { active: true, activeEdgeIds, activeTableIds };
	}

	return {
		active: false,
		activeEdgeIds: new Set<string>(),
		activeTableIds: new Set<string>(),
	};
});

const isGraphTableDimmed = (tableId: string): boolean => {
	if (!graphSpotlightInfo.value.active) return false;
	return !graphSpotlightInfo.value.activeTableIds.has(tableId);
};

const getGraphTablesByPosition = (pos: RelationGraphTable["position"]) =>
	props.scene.tables.filter((t) => t.position === pos);

const computeGraphPaths = () => {
	const container = graphContainerRef.value;
	if (!container) {
		computedEdges.value = [];
		uniquePkPorts.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedEdges.value = [];
		uniquePkPorts.value = [];
		return;
	}

	const edges = props.scene.edges;
	const isJunction = props.scene.layout === "junction";
	const spotlight = graphSpotlightInfo.value;

	const incomingByTarget = new Map<string, string[]>();
	for (const edge of edges) {
		const targetKey = `${edge.toTableId}:${edge.toColKey}`;
		const list = incomingByTarget.get(targetKey) ?? [];
		list.push(edge.id);
		incomingByTarget.set(targetKey, list);
	}

	const nextEdges: ComputedGraphEdge[] = [];
	const pkPortMap = new Map<string, UniquePkPort>();

	for (const edge of edges) {
		const fromCard = container.querySelector<HTMLElement>(
			`[data-cw-table="${edge.fromTableId}"]`,
		);
		const toCard = container.querySelector<HTMLElement>(
			`[data-cw-table="${edge.toTableId}"]`,
		);
		if (!fromCard || !toCard) continue;

		const sRect = fromCard.getBoundingClientRect();
		const tRect = toCard.getBoundingClientRect();
		const dimmed =
			spotlight.active && !spotlight.activeEdgeIds.has(edge.id);

		const isReverseFlow =
			edge.state === "cascade" ||
			edge.state === "set-null" ||
			edge.state === "set-default";

		const targetKey = `${edge.toTableId}:${edge.toColKey}`;

		if (isJunction) {
			const toIsLeft =
				tRect.left + tRect.width / 2 < sRect.left + sRect.width / 2;

			const portX1 =
				sRect.left - cRect.left + sRect.width * (toIsLeft ? 0.28 : 0.72);
			const portY1 = sRect.top - cRect.top;

			const portX2 = tRect.left - cRect.left + tRect.width * 0.5;
			const portY2 = tRect.bottom - cRect.top;

			const pathY1 = portY1 - 6;
			const pathY2 = portY2 + 6;
			const { forwardPath, reversePath, midpoint } = buildVerticalBezier(
				portX1,
				pathY1,
				portX2,
				pathY2,
			);

			nextEdges.push({
				edge,
				d: forwardPath,
				flowPath: isReverseFlow ? reversePath : forwardPath,
				portX1,
				portY1,
				portX2,
				portY2,
				labelX: midpoint.x,
				labelY: midpoint.y,
				fkCardX: portX1 + (toIsLeft ? -16 : 16),
				fkCardY: portY1 - 14,
				isReverseFlow,
				dimmed,
			});

			if (!pkPortMap.has(targetKey)) {
				pkPortMap.set(targetKey, {
					key: targetKey,
					x: portX2,
					y: portY2,
					cardX: portX2 + (toIsLeft ? -16 : 16),
					cardY: portY2 + 14,
					state: edge.state ?? "normal",
					dimmed,
				});
			}
			continue;
		}

		const fromHeader = fromCard.querySelector<HTMLElement>(
			`[data-cw-anchor="${edge.fromTableId}:${edge.fromColKey}"]`,
		);
		const toHeader = toCard.querySelector<HTMLElement>(
			`[data-cw-anchor="${edge.toTableId}:${edge.toColKey}"]`,
		);

		const isFromRight = sRect.left > tRect.left + 8;
		const portX1 = isFromRight
			? sRect.left - cRect.left
			: sRect.right - cRect.left;
		const portX2 = isFromRight
			? tRect.right - cRect.left
			: tRect.left - cRect.left;

		const portY1 = fromHeader
			? fromHeader.getBoundingClientRect().top +
				fromHeader.getBoundingClientRect().height / 2 -
				cRect.top
			: sRect.top + sRect.height / 2 - cRect.top;

		const baseY2 = toHeader
			? toHeader.getBoundingClientRect().top +
				toHeader.getBoundingClientRect().height / 2 -
				cRect.top
			: tRect.top + tRect.height / 2 - cRect.top;

		const incomingList = incomingByTarget.get(targetKey) ?? [edge.id];
		const targetIdx = Math.max(incomingList.indexOf(edge.id), 0);
		const spreadOffset = computeSpreadOffset(
			targetIdx,
			incomingList.length,
			5,
		);
		const arriveY2 = Math.min(
			Math.max(baseY2 + spreadOffset, tRect.top - cRect.top + 10),
			tRect.bottom - cRect.top - 10,
		);

		const dir = portX2 >= portX1 ? 1 : -1;
		const pathX1 = portX1 + dir * 6;
		const pathX2 = portX2 - dir * 6;

		const { forwardPath, reversePath, midpoint } = buildHorizontalBezier(
			pathX1,
			portY1,
			pathX2,
			arriveY2,
			32,
		);

		nextEdges.push({
			edge,
			d: forwardPath,
			flowPath: isReverseFlow ? reversePath : forwardPath,
			portX1,
			portY1,
			portX2,
			portY2: baseY2,
			labelX: midpoint.x,
			labelY: midpoint.y,
			fkCardX: portX1 + dir * 16,
			fkCardY: portY1 - 14,
			isReverseFlow,
			dimmed,
		});

		const existingPk = pkPortMap.get(targetKey);
		const edgeState = edge.state ?? "normal";
		if (!existingPk || (!dimmed && existingPk.dimmed)) {
			pkPortMap.set(targetKey, {
				key: targetKey,
				x: portX2,
				y: baseY2,
				cardX: portX2 - dir * 16,
				cardY: baseY2 - 16,
				state: edgeState,
				dimmed,
			});
		}
	}

	computedEdges.value = nextEdges;
	uniquePkPorts.value = Array.from(pkPortMap.values());
};

const { scheduleRecompute } = useResizeRecompute(
	graphContainerRef,
	computeGraphPaths,
);

watch(() => [props.scene, props.recomputeTick] as const, scheduleRecompute);

const getEdgeStrokeClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "stroke-emerald-500 dark:stroke-emerald-400";
		case "blocked":
			return "stroke-red-500 dark:stroke-red-400";
		case "cascade":
			return "stroke-rose-500 dark:stroke-rose-400";
		case "set-null":
			return "stroke-sky-500 dark:stroke-sky-400";
		default:
			return "stroke-slate-300 dark:stroke-slate-600";
	}
};

const getEdgeDotClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "fill-emerald-500 dark:fill-emerald-400";
		case "blocked":
			return "fill-red-500 dark:fill-red-400";
		case "cascade":
			return "fill-rose-500 dark:fill-rose-400";
		case "set-null":
			return "fill-sky-500 dark:fill-sky-400";
		default:
			return "fill-slate-400 dark:fill-slate-500";
	}
};

const getEdgeMarkerId = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
			return "cw-arrow-active";
		case "blocked":
			return "cw-arrow-blocked";
		case "cascade":
			return "cw-arrow-cascade";
		case "set-null":
			return "cw-arrow-set-null";
		case "set-default":
			return "cw-arrow-set-default";
		default:
			return "cw-arrow-normal";
	}
};

const getEdgePillClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700";
		case "blocked":
			return "bg-red-50 dark:bg-red-950/90 text-red-700 dark:text-red-300 border-red-400 dark:border-red-700";
		case "cascade":
			return "bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700";
		case "set-null":
			return "bg-sky-50 dark:bg-sky-950/90 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700";
		default:
			return "bg-white dark:bg-gray-900 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800";
	}
};

const arrowMarkers = [
	{ id: "cw-arrow-normal", fillClass: "fill-slate-400 dark:fill-slate-500" },
	{ id: "cw-arrow-active", fillClass: "fill-emerald-500 dark:fill-emerald-400" },
	{ id: "cw-arrow-blocked", fillClass: "fill-red-500 dark:fill-red-400" },
	{ id: "cw-arrow-cascade", fillClass: "fill-rose-500 dark:fill-rose-400" },
	{ id: "cw-arrow-set-null", fillClass: "fill-sky-500 dark:fill-sky-400" },
	{
		id: "cw-arrow-set-default",
		fillClass: "fill-emerald-500 dark:fill-emerald-400",
	},
] as const;
</script>

<template>
	<div class="space-y-3">
		<!-- Fallback responsive compatto su schermi stretti -->
		<div class="flex flex-wrap gap-2 md:hidden">
			<div
				v-for="edge in scene.edges"
				:key="'mob-' + edge.id"
				class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold"
				:class="getEdgePillClass(edge.state)"
			>
				<Link2 :size="10" />
				<span>
					{{ edge.fromTableId }}.{{ edge.fromColKey }} →
					{{ edge.toTableId }}.{{ edge.toColKey }}
				</span>
				<span v-if="edge.cardinality" class="opacity-75">
					({{ edge.cardinality }})
				</span>
				<span v-if="edge.actionLabel" class="font-bold">
					· {{ edge.actionLabel }}
				</span>
			</div>
		</div>

		<!-- Contenitore grafo con overlay SVG -->
		<div ref="graphContainerRef" class="relative">
			<!-- LAYOUT A: PIRAMIDE ROVESCIATA PER M:N (JUNCTION TABLE) -->
			<div v-if="scene.layout === 'junction'" class="flex flex-col">
				<div
					class="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10 items-start"
				>
					<div class="flex flex-col gap-3 min-w-0">
						<RelationTableCard
							v-for="tbl in getGraphTablesByPosition('left')"
							:key="tbl.id"
							:table="tbl"
							variant="junction-entity"
						/>
					</div>

					<div class="flex flex-col gap-3 min-w-0">
						<RelationTableCard
							v-for="tbl in getGraphTablesByPosition('right')"
							:key="tbl.id"
							:table="tbl"
							variant="junction-entity"
							:dimmed="isGraphTableDimmed(tbl.id)"
						/>
					</div>
				</div>

				<div class="mt-6 md:mt-24 flex justify-center min-w-0">
					<RelationTableCard
						v-for="tbl in getGraphTablesByPosition('center')"
						:key="tbl.id"
						:table="tbl"
						variant="junction-bridge"
					/>
				</div>
			</div>

			<!-- LAYOUT B: PARENT-CHILDREN CON CORRIDOIO CENTRALE GARANTITO (136px) -->
			<div
				v-else
				class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_136px_minmax(0,1.25fr)] gap-y-4 md:gap-y-0 items-center"
			>
				<div
					class="md:col-start-1 self-center flex flex-col gap-3 min-w-0"
				>
					<RelationTableCard
						v-for="tbl in getGraphTablesByPosition('left')"
						:key="tbl.id"
						:table="tbl"
						variant="parent"
					/>
				</div>

				<div class="md:col-start-3 flex flex-col gap-3.5 min-w-0">
					<RelationTableCard
						v-for="tbl in getGraphTablesByPosition('right')"
						:key="tbl.id"
						:table="tbl"
						variant="child"
						:dimmed="isGraphTableDimmed(tbl.id)"
					/>
				</div>
			</div>

			<!-- Overlay SVG curve Bezier dinamiche + particelle animate (desktop md+) -->
			<svg
				v-if="computedEdges.length > 0"
				class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
			>
				<defs>
					<marker
						v-for="m in arrowMarkers"
						:key="m.id"
						:id="m.id"
						markerWidth="5"
						markerHeight="5"
						refX="4.5"
						refY="2.5"
						orient="auto"
					>
						<path
							d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
							:class="m.fillClass"
						/>
					</marker>
				</defs>

				<g
					v-for="item in computedEdges"
					:key="item.edge.id"
					:class="
						item.dimmed
							? 'opacity-25 transition-opacity duration-200'
							: 'opacity-100 transition-opacity duration-200'
					"
				>
					<path
						:d="item.flowPath"
						fill="none"
						:stroke-width="item.dimmed ? 1.5 : 2.5"
						stroke-opacity="0.22"
						:class="getEdgeStrokeClass(item.edge.state)"
					/>
					<path
						:d="item.flowPath"
						fill="none"
						:stroke-width="item.dimmed ? 1.4 : 2"
						:stroke-dasharray="item.dimmed ? undefined : '6 6'"
						:marker-end="`url(#${getEdgeMarkerId(item.edge.state)})`"
						:class="[
							getEdgeStrokeClass(item.edge.state),
							item.dimmed
								? ''
								: item.edge.state === 'blocked'
									? 'cw-edge-blocked'
									: 'cw-edge-flow',
						]"
					/>
					<circle
						v-if="
							!item.dimmed &&
							item.edge.state !== 'blocked' &&
							!reducedMotion
						"
						:key="item.flowPath"
						r="3.2"
						:class="getEdgeDotClass(item.edge.state)"
					>
						<animateMotion
							dur="2.2s"
							repeatCount="indefinite"
							:path="item.flowPath"
						/>
					</circle>

					<circle
						:cx="item.portX1"
						:cy="item.portY1"
						r="4"
						stroke-width="2"
						class="fill-white dark:fill-slate-900"
						:class="getEdgeStrokeClass(item.edge.state)"
					/>
				</g>

				<circle
					v-for="pk in uniquePkPorts"
					:key="'pk-port-' + pk.key"
					:cx="pk.x"
					:cy="pk.y"
					r="4"
					stroke-width="2"
					class="fill-white dark:fill-slate-900 transition-opacity duration-200"
					:class="[
						getEdgeStrokeClass(pk.state),
						pk.dimmed ? 'opacity-25' : 'opacity-100',
					]"
				/>
			</svg>

			<!-- Layer badge HTML centrato nel corridoio (t = 0.5) + cardinalità 1 / N -->
			<div
				v-if="computedEdges.length > 0"
				class="hidden md:block absolute inset-0 pointer-events-none z-20"
			>
				<template
					v-for="item in computedEdges"
					:key="'lbl-' + item.edge.id"
				>
					<span
						:style="{
							left: `${item.fkCardX}px`,
							top: `${item.fkCardY}px`,
						}"
						class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-gray-500 dark:text-gray-400 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-gray-200/70 dark:border-gray-700/70 transition-opacity duration-200"
						:class="item.dimmed ? 'opacity-25' : 'opacity-100'"
					>
						N
					</span>
					<div
						v-if="item.edge.actionLabel"
						:style="{
							left: `${item.labelX}px`,
							top: `${item.labelY}px`,
						}"
						class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border shadow-xs font-mono text-[9px] font-bold whitespace-nowrap transition-opacity duration-200"
						:class="[
							getEdgePillClass(item.edge.state),
							item.dimmed ? 'opacity-25' : 'opacity-100',
						]"
					>
						{{ item.edge.actionLabel }}
					</div>
				</template>

				<span
					v-for="pk in uniquePkPorts"
					:key="'pk-card-' + pk.key"
					:style="{ left: `${pk.cardX}px`, top: `${pk.cardY}px` }"
					class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-emerald-200/80 dark:border-emerald-800/80 transition-opacity duration-200"
					:class="pk.dimmed ? 'opacity-25' : 'opacity-100'"
				>
					1
				</span>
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

@keyframes cw-pulse-block {
	0%,
	100% {
		stroke-opacity: 0.45;
	}
	50% {
		stroke-opacity: 1;
	}
}

.cw-edge-flow {
	animation: cw-dash-flow 1.2s linear infinite;
}

.cw-edge-blocked {
	animation: cw-pulse-block 1.3s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
	.cw-edge-flow,
	.cw-edge-blocked {
		animation: none;
	}
}
</style>
