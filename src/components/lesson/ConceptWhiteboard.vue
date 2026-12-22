<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
	ArrowLeft,
	ArrowRight,
	ArrowDown,
	RotateCcw,
	Key,
	Link2,
	Table,
	Database,
	ShieldCheck,
	ShieldAlert,
	Trash2,
	Terminal,
	Sparkles,
	CheckCircle2,
	XCircle,
	AlertTriangle,
} from "lucide-vue-next";
import type {
	WhiteboardFrame,
	FlowRow,
	SkeletonCol,
	RelationGraphEdge,
	RelationGraphEdgeState,
	RelationGraphRow,
	RelationGraphTable,
	JoinMatchEdge,
	JoinMatchNullIndicator,
	JoinMatchRow,
} from "../../data/lessons";

const props = defineProps<{
	frames: WhiteboardFrame[];
	frameIndex: number;
}>();

const emit = defineEmits<{
	(e: "update:frameIndex", index: number): void;
}>();

const currentFrame = computed<WhiteboardFrame | undefined>(
	() => props.frames[props.frameIndex] ?? props.frames[0],
);

const isFirst = computed(() => props.frameIndex <= 0);
const isLast = computed(() => props.frameIndex >= props.frames.length - 1);

const goPrev = () => {
	if (!isFirst.value) emit("update:frameIndex", props.frameIndex - 1);
};

const goNext = () => {
	if (!isLast.value) emit("update:frameIndex", props.frameIndex + 1);
};

const replay = () => {
	emit("update:frameIndex", 0);
};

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

const getFlowRowClass = (status: FlowRow["status"]) => {
	switch (status) {
		case "matched":
			return "bg-emerald-50/70 dark:bg-emerald-950/35 text-gray-900 dark:text-gray-100";
		case "inserted":
			return "bg-emerald-50/90 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100";
		case "updated":
			return "bg-amber-50/90 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100";
		case "deleted":
			return "bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-75 line-through";
		case "dimmed":
			return "text-gray-400 dark:text-gray-600 opacity-35";
		default:
			return "text-gray-800 dark:text-gray-200";
	}
};

// --- LOGICA ARCHI SVG PER SCENA 'relation-graph' ---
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

const graphContainerRef = ref<HTMLElement | null>(null);
const computedEdges = ref<ComputedGraphEdge[]>([]);
const uniquePkPorts = ref<UniquePkPort[]>([]);

// --- LOGICA ARCHI SVG PER SCENA 'join-match' ---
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

const joinStageRef = ref<HTMLElement | null>(null);
const computedJoinEdges = ref<ComputedJoinMatchEdge[]>([]);
const computedJoinNullStubs = ref<ComputedJoinNullStub[]>([]);

const prefersReducedMotion = ref(false);
let resizeObserver: ResizeObserver | null = null;
let joinResizeObserver: ResizeObserver | null = null;
let rafId: number | null = null;
let joinRafId: number | null = null;
let reducedMotionQuery: MediaQueryList | null = null;

const updateReducedMotion = () => {
	prefersReducedMotion.value = Boolean(reducedMotionQuery?.matches);
};

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
	reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	updateReducedMotion();
	reducedMotionQuery.addEventListener?.("change", updateReducedMotion);
}

const evalCubicBezier = (
	x1: number,
	y1: number,
	cx1: number,
	cy1: number,
	cx2: number,
	cy2: number,
	x2: number,
	y2: number,
	t: number,
) => {
	const u = 1 - t;
	const tt = t * t;
	const uu = u * u;
	const uuu = uu * u;
	const ttt = tt * t;
	return {
		x: uuu * x1 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x2,
		y: uuu * y1 + 3 * uu * t * cy1 + 3 * u * tt * cy2 + ttt * y2,
	};
};

const graphSpotlightInfo = computed(() => {
	const frame = currentFrame.value;
	if (!frame || frame.scene.kind !== "relation-graph") {
		return {
			active: false,
			activeEdgeIds: new Set<string>(),
			activeTableIds: new Set<string>(),
		};
	}

	const edges = frame.scene.edges;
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

const computeGraphPaths = () => {
	const frame = currentFrame.value;
	const container = graphContainerRef.value;
	if (!frame || frame.scene.kind !== "relation-graph" || !container) {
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

	const edges = frame.scene.edges;
	const isJunction = frame.scene.layout === "junction";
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
			// Piramide rovesciata M:N: Tabella Ponte sotto -> Entità A (alto-sx) & Entità B (alto-dx)
			const toIsLeft =
				tRect.left + tRect.width / 2 < sRect.left + sRect.width / 2;

			const portX1 =
				sRect.left - cRect.left + sRect.width * (toIsLeft ? 0.28 : 0.72);
			const portY1 = sRect.top - cRect.top;

			const portX2 = tRect.left - cRect.left + tRect.width * 0.5;
			const portY2 = tRect.bottom - cRect.top;

			// Ferma la linea 6px prima dei port dot così le punte non toccano mai il pallino
			const pathY1 = portY1 - 6;
			const pathY2 = portY2 + 6;
			const cy = (pathY1 + pathY2) / 2;

			const forwardPath = `M ${portX1} ${pathY1} C ${portX1} ${cy}, ${portX2} ${cy}, ${portX2} ${pathY2}`;
			const reversePath = `M ${portX2} ${pathY2} C ${portX2} ${cy}, ${portX1} ${cy}, ${portX1} ${pathY1}`;
			const pt = evalCubicBezier(
				portX1,
				pathY1,
				portX1,
				cy,
				portX2,
				cy,
				portX2,
				pathY2,
				0.5,
			);

			nextEdges.push({
				edge,
				d: forwardPath,
				flowPath: isReverseFlow ? reversePath : forwardPath,
				portX1,
				portY1,
				portX2,
				portY2,
				labelX: pt.x,
				labelY: pt.y,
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

		// Layout parent-children con corridoio orizzontale garantito (136px)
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
		const targetCount = incomingList.length;
		// Offset simmetrici -5px, 0, +5px sul punto di arrivo
		const spreadOffset =
			targetCount > 1 ? (targetIdx - (targetCount - 1) / 2) * 5 : 0;
		const arriveY2 = Math.min(
			Math.max(baseY2 + spreadOffset, tRect.top - cRect.top + 10),
			tRect.bottom - cRect.top - 10,
		);

		const dir = portX2 >= portX1 ? 1 : -1;
		// Ferma la curva 6px prima di entrambi i port dot
		const pathX1 = portX1 + dir * 6;
		const pathX2 = portX2 - dir * 6;

		const dx = Math.max(Math.abs(pathX2 - pathX1) * 0.45, 32);
		const cx1 = pathX1 + dir * dx;
		const cx2 = pathX2 - dir * dx;

		const forwardPath = `M ${pathX1} ${portY1} C ${cx1} ${portY1}, ${cx2} ${arriveY2}, ${pathX2} ${arriveY2}`;
		const reversePath = `M ${pathX2} ${arriveY2} C ${cx2} ${arriveY2}, ${cx1} ${portY1}, ${pathX1} ${portY1}`;

		// Badge centrato esattamente nel corridoio libero (t = 0.5)
		const pt = evalCubicBezier(
			pathX1,
			portY1,
			cx1,
			portY1,
			cx2,
			arriveY2,
			pathX2,
			arriveY2,
			0.5,
		);

		nextEdges.push({
			edge,
			d: forwardPath,
			flowPath: isReverseFlow ? reversePath : forwardPath,
			portX1,
			portY1,
			portX2,
			portY2: baseY2,
			labelX: pt.x,
			labelY: pt.y,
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

const scheduleComputePaths = () => {
	nextTick(() => {
		if (rafId !== null) cancelAnimationFrame(rafId);
		rafId = requestAnimationFrame(() => {
			rafId = null;
			computeGraphPaths();
		});
	});
	scheduleComputeJoinPaths();
};

const computeJoinMatchPaths = () => {
	const frame = currentFrame.value;
	const container = joinStageRef.value;
	if (!frame || frame.scene.kind !== "join-match" || !container) {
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

	const edges = frame.scene.edges;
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
		const lPos = Math.max(ll.indexOf(edge.id), 0);
		const lSpread =
			ll.length > 1 ? (lPos - (ll.length - 1) / 2) * 4 : 0;

		const rl = inByRight.get(edge.rightRowId) ?? [edge.id];
		const rPos = Math.max(rl.indexOf(edge.id), 0);
		const rSpread =
			rl.length > 1 ? (rPos - (rl.length - 1) / 2) * 4 : 0;

		const pathX1 = portXLeft + 6;
		const pathX2 = portXRight - 6;
		const dx = Math.max((pathX2 - pathX1) * 0.45, 24);
		const y1 = baseY1 + lSpread;
		const y2 = baseY2 + rSpread;

		nextEdges.push({
			edge,
			d: `M ${pathX1} ${y1} C ${pathX1 + dx} ${y1}, ${pathX2 - dx} ${y2}, ${pathX2} ${y2}`,
			portX1: portXLeft,
			portY1: baseY1,
			portX2: portXRight,
			portY2: baseY2,
		});
	}

	const nextStubs: ComputedJoinNullStub[] = [];
	for (const ind of frame.scene.nullIndicators ?? []) {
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

const scheduleComputeJoinPaths = () => {
	nextTick(() => {
		if (joinRafId !== null) cancelAnimationFrame(joinRafId);
		joinRafId = requestAnimationFrame(() => {
			joinRafId = null;
			computeJoinMatchPaths();
		});
	});
};

watch(graphContainerRef, (el) => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		resizeObserver = new ResizeObserver(() => {
			scheduleComputePaths();
		});
		resizeObserver.observe(el);
		scheduleComputePaths();
	}
});

watch(joinStageRef, (el) => {
	joinResizeObserver?.disconnect();
	joinResizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		joinResizeObserver = new ResizeObserver(() => {
			scheduleComputeJoinPaths();
		});
		joinResizeObserver.observe(el);
		scheduleComputeJoinPaths();
	}
});

watch(
	() => [props.frameIndex, props.frames],
	() => {
		scheduleComputePaths();
	},
	{ immediate: true },
);

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	joinResizeObserver?.disconnect();
	joinResizeObserver = null;
	reducedMotionQuery?.removeEventListener?.("change", updateReducedMotion);
	if (rafId !== null) {
		cancelAnimationFrame(rafId);
		rafId = null;
	}
	if (joinRafId !== null) {
		cancelAnimationFrame(joinRafId);
		joinRafId = null;
	}
});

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

const getGraphTablesByPosition = (
	tables: RelationGraphTable[],
	pos: RelationGraphTable["position"],
) => tables.filter((t) => t.position === pos);

const getGraphRowClass = (status: RelationGraphRow["status"]) => {
	switch (status) {
		case "highlight":
			return "bg-emerald-50/85 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 font-semibold";
		case "updated":
			return "bg-sky-50/90 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100";
		case "deleted":
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-80 line-through";
		case "blocked":
			return "bg-red-50/90 dark:bg-red-950/50 text-red-800 dark:text-red-200 font-semibold";
		default:
			return "text-gray-700 dark:text-gray-300";
	}
};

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
</script>

<template>
	<div
		v-if="currentFrame"
		class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950 overflow-hidden transition-colors duration-300"
	>
		<!-- Header Lavagna -->
		<div
			class="px-4 py-2.5 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 flex items-center justify-between gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
			>
				{{ currentFrame.badge }}
			</span>
			<span
				class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
			>
				Passaggio {{ frameIndex + 1 }} di {{ frames.length }}
			</span>
		</div>

		<!-- Area Lavagna Puntinata -->
		<div
			class="p-5 space-y-4 min-h-[220px] flex flex-col justify-between bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
		>
			<Transition
				name="wb-fade"
				mode="out-in"
				@after-enter="scheduleComputePaths"
			>
				<div :key="frameIndex" class="space-y-4">
					<!-- Comando SQL reale dello step (se presente) -->
					<div
						v-if="currentFrame.commandSql"
						class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-900 dark:bg-black/80 px-3.5 py-2.5 flex items-start gap-2.5 shadow-xs"
					>
						<Terminal
							:size="14"
							class="text-emerald-400 shrink-0 mt-0.5"
						/>
						<code
							class="font-mono text-xs text-emerald-300 leading-relaxed break-words"
						>
							{{ currentFrame.commandSql }}
						</code>
					</div>

					<!-- SCENA 1: DATABASE VUOTO / TABELLA ELIMINATA -->
					<div
						v-if="currentFrame.scene.kind === 'empty-db'"
						class="rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center gap-2 bg-white/80 dark:bg-gray-900/80"
						:class="
							currentFrame.scene.droppedTableName
								? 'border-red-300 dark:border-red-800/70'
								: 'border-gray-300 dark:border-gray-700'
						"
					>
						<component
							:is="
								currentFrame.scene.droppedTableName
									? Trash2
									: Database
							"
							:size="24"
							:class="
								currentFrame.scene.droppedTableName
									? 'text-red-500'
									: 'text-gray-400 dark:text-gray-500'
							"
						/>
						<p
							class="font-mono text-xs font-bold text-gray-700 dark:text-gray-200"
						>
							Schema: {{ currentFrame.scene.schemaName }}
						</p>
						<p
							class="text-xs text-gray-500 dark:text-gray-400 max-w-md"
						>
							{{ currentFrame.scene.message }}
						</p>
					</div>

					<!-- SCENA 2: SCHELETRO COLONNE (DDL) -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'schema-skeleton'
						"
						class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
					>
						<div
							class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
						>
							<span
								class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
							>
								<Table :size="13" class="text-emerald-500" />
								public.{{ currentFrame.scene.tableName }}
							</span>
							<span
								class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
							>
								{{
									currentFrame.scene.columns.filter(
										(c) => c.status !== "dropped",
									).length
								}}
								colonne attive
							</span>
						</div>

						<div class="p-3.5 overflow-x-auto">
							<div class="flex items-stretch gap-2 min-w-max">
								<div
									v-for="col in currentFrame.scene.columns"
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
												+ NUOVA
											</span>
											<span
												v-else-if="
													col.status === 'dropped'
												"
												class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
											>
												- RIMOSSA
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
										{{ col.placeholder || "valore…" }}
									</div>
								</div>
							</div>
						</div>
					</div>

					<!-- SCENA 3: FLUSSO TABELLA (SELECT / FILTER / DML DIFF) -->
					<div
						v-else-if="currentFrame.scene.kind === 'table-flow'"
						class="space-y-3"
					>
						<div
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
						>
							<div
								class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
							>
								<span
									class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
								>
									<Table
										:size="13"
										class="text-emerald-500"
									/>
									{{ currentFrame.scene.tableName }}
								</span>
								<span
									class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
								>
									{{ currentFrame.scene.rows.length }} righe
								</span>
							</div>

							<div class="overflow-x-auto">
								<table
									class="w-full text-left border-collapse font-mono text-xs"
								>
									<thead>
										<tr
											class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900"
										>
											<th
												v-if="
													currentFrame.scene.rows.some(
														(r) =>
															r.ctid ||
															r.status ===
																'inserted' ||
															r.status ===
																'updated' ||
															r.status ===
																'deleted',
													)
												"
												class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-semibold"
											>
												Info
											</th>
											<th
												v-for="col in currentFrame.scene
													.columns"
												:key="col.key"
												class="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold"
												:class="
													col.highlight ===
														'selected' ||
													col.highlight === 'added'
														? 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
														: col.highlight ===
															  'dimmed'
															? 'text-gray-300 dark:text-gray-600'
															: 'text-gray-500 dark:text-gray-400'
												"
											>
												{{ col.label }}
												<span
													v-if="
														col.highlight ===
														'added'
													"
													class="ml-1 text-[9px]"
													>+</span
												>
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<tr
											v-for="row in currentFrame.scene
												.rows"
											:key="row.id"
											:class="getFlowRowClass(row.status)"
										>
											<td
												v-if="
													currentFrame.scene.rows.some(
														(r) =>
															r.ctid ||
															r.status ===
																'inserted' ||
															r.status ===
																'updated' ||
															r.status ===
																'deleted',
													)
												"
												class="px-3 py-2 whitespace-nowrap text-[10px]"
											>
												<div
													class="flex flex-col gap-0.5"
												>
													<span
														v-if="
															row.status ===
															'inserted'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
													>
														+ INSERTED
													</span>
													<span
														v-else-if="
															row.status ===
															'updated'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
													>
														~ UPDATED
													</span>
													<span
														v-else-if="
															row.status ===
															'deleted'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
													>
														- DELETED
													</span>
													<span
														v-if="
															row.prevCtid &&
															row.ctid
														"
														class="text-[9px] text-amber-600 dark:text-amber-400"
													>
														ctid
														{{ row.prevCtid }} →
														{{ row.ctid }}
													</span>
													<span
														v-else-if="row.ctid"
														class="text-[9px] text-gray-400 dark:text-gray-500"
													>
														ctid {{ row.ctid }}
													</span>
												</div>
											</td>

											<td
												v-for="col in currentFrame.scene
													.columns"
												:key="col.key"
												class="px-3 py-2 whitespace-nowrap"
												:class="
													(row.status === 'matched' &&
														col.highlight ===
															'selected') ||
													col.highlight === 'added'
														? 'bg-emerald-100/60 dark:bg-emerald-900/30 font-semibold text-emerald-900 dark:text-emerald-200'
														: col.highlight ===
															  'dimmed'
															? 'opacity-40'
															: ''
												"
											>
												<template
													v-if="
														row.changedCells &&
														row.changedCells[
															col.key
														]
													"
												>
													<span
														class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60"
													>
														<span
															class="line-through opacity-70"
															>{{
																row
																	.changedCells[
																	col.key
																]?.before
															}}</span
														>
														<ArrowRight
															:size="10"
														/>
														<span
															class="font-bold"
															>{{
																row
																	.changedCells[
																	col.key
																]?.after
															}}</span
														>
													</span>
												</template>
												<span
													v-else
													:class="
														row.cells[col.key] ===
														'NULL'
															? 'italic text-gray-400 dark:text-gray-500'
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

						<!-- Nota informativa opzionale -->
						<p
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>

						<!-- Output Proiezione / RETURNING opzionale -->
						<template
							v-if="
								currentFrame.scene.outputColumns &&
								currentFrame.scene.outputRows
							"
						>
							<div class="flex justify-center">
								<ArrowDown
									:size="16"
									class="text-emerald-500"
								/>
							</div>
							<div
								class="rounded-xl border border-emerald-300/80 dark:border-emerald-800/70 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
							>
								<div
									class="px-3.5 py-2 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
								>
									<Sparkles :size="13" />
									<span>{{
										currentFrame.scene.outputTitle ||
										"Risultato"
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
													v-for="col in currentFrame
														.scene.outputColumns"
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
												v-for="(r, idx) in currentFrame
													.scene.outputRows"
												:key="idx"
											>
												<td
													v-for="col in currentFrame
														.scene.outputColumns"
													:key="col"
													class="px-3 py-2 text-gray-800 dark:text-gray-100"
												>
													{{ r[col] }}
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</template>
					</div>

					<!-- SCENA 4: SCUDO VINCOLI (NOT NULL, UNIQUE, CHECK, DEFAULT) -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'constraint-gate'
						"
						class="space-y-3"
					>
						<!-- Riga in ingresso -->
						<div
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-3"
						>
							<p
								class="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 mb-2"
							>
								Riga in ingresso
							</p>
							<div class="flex flex-wrap gap-2">
								<div
									v-for="item in currentFrame.scene
										.incomingValues"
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
									<span class="text-[10px] opacity-70"
										>{{ item.col }}:</span
									>
									<span>{{ item.val }}</span>
								</div>
							</div>
						</div>

						<!-- Scudo di controllo PostgreSQL -->
						<div class="flex justify-center">
							<ArrowDown
								:size="15"
								:class="
									currentFrame.scene.verdict === 'pass'
										? 'text-emerald-500'
										: 'text-red-500'
								"
							/>
						</div>

						<div
							class="rounded-xl border px-4 py-3 flex items-start gap-3"
							:class="
								currentFrame.scene.verdict === 'pass'
									? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
									: 'bg-red-50/90 dark:bg-red-950/45 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200'
							"
						>
							<component
								:is="
									currentFrame.scene.verdict === 'pass'
										? ShieldCheck
										: ShieldAlert
								"
								:size="18"
								class="shrink-0 mt-0.5"
								:class="
									currentFrame.scene.verdict === 'pass'
										? 'text-emerald-600 dark:text-emerald-400'
										: 'text-red-600 dark:text-red-400'
								"
							/>
							<div class="space-y-0.5 text-xs">
								<div
									class="flex items-center gap-2 flex-wrap font-mono font-bold"
								>
									<span>{{
										currentFrame.scene.ruleLabel
									}}</span>
									<span
										class="px-1.5 py-0.5 rounded text-[10px]"
										:class="
											currentFrame.scene.verdict ===
											'pass'
												? 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
												: 'bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200'
										"
									>
										{{
											currentFrame.scene.verdict ===
											"pass"
												? "APPROVATO"
												: `BLOCCATO · SQLSTATE ${currentFrame.scene.sqlState || ""}`
										}}
									</span>
								</div>
								<p class="text-xs opacity-90">
									{{ currentFrame.scene.reason }}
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
								<span
									class="font-bold text-gray-700 dark:text-gray-200"
								>
									Tabella {{ currentFrame.scene.tableName }}
								</span>
								<span class="text-gray-400 dark:text-gray-500">
									{{ currentFrame.scene.existingRows.length }}
									{{
										currentFrame.scene.existingRows
											.length === 1
											? "riga"
											: "righe"
									}}
								</span>
							</div>

							<div
								v-if="
									currentFrame.scene.existingRows.length > 0
								"
								class="overflow-x-auto"
							>
								<table
									class="w-full text-left border-collapse font-mono text-xs"
								>
									<thead>
										<tr
											class="border-b border-gray-200 dark:border-gray-800"
										>
											<th
												v-for="col in currentFrame.scene
													.existingColumns"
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
											v-for="(r, idx) in currentFrame
												.scene.existingRows"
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
												v-for="col in currentFrame.scene
													.existingColumns"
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
								Tabella ancora vuota (0 righe salvate).
							</div>
						</div>
					</div>

					<!-- SCENA 5: GRAFO RELAZIONI PK ↔ FK CON ARCHI SVG BEZIER -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'relation-graph'
						"
						class="space-y-3"
					>
						<!-- Fallback responsive compatto su schermi stretti -->
						<div class="flex flex-wrap gap-2 md:hidden">
							<div
								v-for="edge in currentFrame.scene.edges"
								:key="'mob-' + edge.id"
								class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold"
								:class="getEdgePillClass(edge.state)"
							>
								<Link2 :size="10" />
								<span>
									{{ edge.fromTableId }}.{{ edge.fromColKey }}
									→ {{ edge.toTableId }}.{{ edge.toColKey }}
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
							<div
								v-if="currentFrame.scene.layout === 'junction'"
								class="flex flex-col"
							>
								<!-- Riga superiore: Entità A (sx) & Entità B (dx) -->
								<div
									class="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10 items-start"
								>
									<!-- Entità A (left) -->
									<div class="flex flex-col gap-3 min-w-0">
										<div
											v-for="tbl in getGraphTablesByPosition(
												currentFrame.scene.tables,
												'left',
											)"
											:key="tbl.id"
											:data-cw-table="tbl.id"
											class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
										>
											<div
												class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
											>
												<span
													class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
												>
													<Table
														:size="12"
														class="text-emerald-500 shrink-0"
													/>
													<span>{{
														tbl.tableName
													}}</span>
												</span>
												<span
													v-if="tbl.role"
													class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ tbl.role }}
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
																v-for="col in tbl.columns"
																:key="col.key"
																:data-cw-anchor="`${tbl.id}:${col.key}`"
																class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
															>
																<span
																	class="inline-flex items-center gap-1"
																>
																	<span>{{
																		col.label
																	}}</span>
																	<span
																		v-if="
																			col.badge ===
																				'PK' ||
																			col.badge ===
																				'PK+FK'
																		"
																		class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																	>
																		<Key
																			:size="
																				8
																			"
																		/>
																		PK
																	</span>
																</span>
															</th>
														</tr>
													</thead>
													<tbody
														class="divide-y divide-gray-100 dark:divide-gray-800/70"
													>
														<tr
															v-for="row in tbl.rows"
															:key="row.id"
															:class="
																getGraphRowClass(
																	row.status,
																)
															"
														>
															<td
																v-for="col in tbl.columns"
																:key="col.key"
																class="px-2.5 py-1.5 whitespace-nowrap"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</td>
														</tr>
													</tbody>
												</table>
											</div>
										</div>
									</div>

									<!-- Entità B (right) -->
									<div class="flex flex-col gap-3 min-w-0">
										<div
											v-for="tbl in getGraphTablesByPosition(
												currentFrame.scene.tables,
												'right',
											)"
											:key="tbl.id"
											:data-cw-table="tbl.id"
											class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-opacity duration-200"
											:class="
												isGraphTableDimmed(tbl.id)
													? 'opacity-35'
													: 'opacity-100'
											"
										>
											<div
												class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
											>
												<span
													class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
												>
													<Table
														:size="12"
														class="text-emerald-500 shrink-0"
													/>
													<span>{{
														tbl.tableName
													}}</span>
												</span>
												<span
													v-if="tbl.role"
													class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ tbl.role }}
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
																v-for="col in tbl.columns"
																:key="col.key"
																:data-cw-anchor="`${tbl.id}:${col.key}`"
																class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
															>
																<span
																	class="inline-flex items-center gap-1"
																>
																	<span>{{
																		col.label
																	}}</span>
																	<span
																		v-if="
																			col.badge ===
																				'PK' ||
																			col.badge ===
																				'PK+FK'
																		"
																		class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																	>
																		<Key
																			:size="
																				8
																			"
																		/>
																		PK
																	</span>
																</span>
															</th>
														</tr>
													</thead>
													<tbody
														class="divide-y divide-gray-100 dark:divide-gray-800/70"
													>
														<tr
															v-for="row in tbl.rows"
															:key="row.id"
															:class="
																getGraphRowClass(
																	row.status,
																)
															"
														>
															<td
																v-for="col in tbl.columns"
																:key="col.key"
																class="px-2.5 py-1.5 whitespace-nowrap"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</td>
														</tr>
													</tbody>
												</table>
											</div>
										</div>
									</div>
								</div>

								<!-- Riga inferiore: Tabella Ponte centrata con corridoio verticale dedicato (~84-96px) -->
								<div
									class="mt-6 md:mt-24 flex justify-center min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'center',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="w-full md:max-w-[360px] rounded-xl border-2 border-purple-300 dark:border-purple-700/80 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
									>
										<div
											class="px-3 py-1.5 bg-purple-50/90 dark:bg-purple-950/50 border-b border-purple-200 dark:border-purple-800/70 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-purple-900 dark:text-purple-200 truncate"
											>
												<Link2
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300"
											>
												{{ tbl.role }}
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
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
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
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															{{
																row.cells[
																	col.key
																]
															}}
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>
							</div>

							<!-- LAYOUT B: PARENT-CHILDREN CON CORRIDOIO CENTRALE GARANTITO (136px) -->
							<div
								v-else
								class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_136px_minmax(0,1.25fr)] gap-y-4 md:gap-y-0 items-center"
							>
								<!-- Colonna 1: Padre (centrata verticalmente per apertura a ventaglio simmetrica) -->
								<div
									class="md:col-start-1 self-center flex flex-col gap-3 min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'left',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
									>
										<div
											class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-emerald-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
											>
												{{ tbl.role }}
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
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key
																		:size="
																			8
																		"
																	/>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2
																		:size="
																			8
																		"
																	/>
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
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															{{
																row.cells[
																	col.key
																]
															}}
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>

								<!-- Colonna 3: Figlie impilate (Colonna 2 = corridoio libero 136px) -->
								<div
									class="md:col-start-3 flex flex-col gap-3.5 min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'right',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-opacity duration-200"
										:class="
											isGraphTableDimmed(tbl.id)
												? 'opacity-35'
												: 'opacity-100'
										"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ tbl.role }}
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
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key
																		:size="
																			8
																		"
																	/>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2
																		:size="
																			8
																		"
																	/>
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
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															<template
																v-if="
																	row.changedCells &&
																	row
																		.changedCells[
																		col.key
																	]
																"
															>
																<span
																	class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-200/70 dark:bg-sky-900/70 text-sky-900 dark:text-sky-100"
																>
																	<span
																		class="line-through opacity-70"
																	>
																		{{
																			row
																				.changedCells[
																				col
																					.key
																			]
																				?.before
																		}}
																	</span>
																	<ArrowRight
																		:size="
																			9
																		"
																	/>
																	<span
																		class="font-bold"
																	>
																		{{
																			row
																				.changedCells[
																				col
																					.key
																			]
																				?.after
																		}}
																	</span>
																</span>
															</template>
															<span
																v-else
																:class="
																	row.cells[
																		col.key
																	] === 'NULL'
																		? 'italic text-sky-600 dark:text-sky-400 font-semibold'
																		: ''
																"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</span>
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>
							</div>

							<!-- Overlay SVG curve Bezier dinamiche + particelle animate (desktop md+) -->
							<svg
								v-if="computedEdges.length > 0"
								class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
							>
								<defs>
									<marker
										id="cw-arrow-normal"
										markerWidth="5"
										markerHeight="5"
										refX="4.5"
										refY="2.5"
										orient="auto"
									>
										<path
											d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
											class="fill-slate-400 dark:fill-slate-500"
										/>
									</marker>
									<marker
										id="cw-arrow-active"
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
										id="cw-arrow-blocked"
										markerWidth="5"
										markerHeight="5"
										refX="4.5"
										refY="2.5"
										orient="auto"
									>
										<path
											d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
											class="fill-red-500 dark:fill-red-400"
										/>
									</marker>
									<marker
										id="cw-arrow-cascade"
										markerWidth="5"
										markerHeight="5"
										refX="4.5"
										refY="2.5"
										orient="auto"
									>
										<path
											d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
											class="fill-rose-500 dark:fill-rose-400"
										/>
									</marker>
									<marker
										id="cw-arrow-set-null"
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
									<marker
										id="cw-arrow-set-default"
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
									<!-- Track base morbido -->
									<path
										:d="item.flowPath"
										fill="none"
										:stroke-width="item.dimmed ? 1.5 : 2.5"
										stroke-opacity="0.22"
										:class="
											getEdgeStrokeClass(item.edge.state)
										"
									/>
									<!-- Curva tratteggiata animata nella direzione logica del flusso -->
									<path
										:d="item.flowPath"
										fill="none"
										:stroke-width="item.dimmed ? 1.4 : 2"
										:stroke-dasharray="
											item.dimmed ? undefined : '6 6'
										"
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
									<!-- Particella luminosa (nessuna se bloccato, attenuato o reduced-motion) -->
									<circle
										v-if="
											!item.dimmed &&
											item.edge.state !== 'blocked' &&
											!prefersReducedMotion
										"
										:key="item.flowPath"
										r="3.2"
										:class="
											getEdgeDotClass(item.edge.state)
										"
									>
										<animateMotion
											dur="2.2s"
											repeatCount="indefinite"
											:path="item.flowPath"
										/>
									</circle>

									<!-- Port handle circolare lato FK (8px, fill adattivo Light/Dark) -->
									<circle
										:cx="item.portX1"
										:cy="item.portY1"
										r="4"
										stroke-width="2"
										class="fill-white dark:fill-slate-900"
										:class="
											getEdgeStrokeClass(item.edge.state)
										"
									/>
								</g>

								<!-- Port handle circolare deduplicato lato PK (1 per ancora PK unica) -->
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

							<!-- Layer badge HTML centrato nel corridoio (t = 0.5) + cardinalità 1 (deduplicata) / N -->
							<div
								v-if="computedEdges.length > 0"
								class="hidden md:block absolute inset-0 pointer-events-none z-20"
							>
								<template
									v-for="item in computedEdges"
									:key="'lbl-' + item.edge.id"
								>
									<!-- Cardinalità N vicino al port FK -->
									<span
										:style="{
											left: `${item.fkCardX}px`,
											top: `${item.fkCardY}px`,
										}"
										class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-gray-500 dark:text-gray-400 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-gray-200/70 dark:border-gray-700/70 transition-opacity duration-200"
										:class="
											item.dimmed
												? 'opacity-25'
												: 'opacity-100'
										"
									>
										N
									</span>
									<!-- Badge centrale compatto -->
									<div
										v-if="item.edge.actionLabel"
										:style="{
											left: `${item.labelX}px`,
											top: `${item.labelY}px`,
										}"
										class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border shadow-xs font-mono text-[9px] font-bold whitespace-nowrap transition-opacity duration-200"
										:class="[
											getEdgePillClass(item.edge.state),
											item.dimmed
												? 'opacity-25'
												: 'opacity-100',
										]"
									>
										{{ item.edge.actionLabel }}
									</div>
								</template>

								<!-- Un solo micro-badge 1 per ciascuna ancora PK unica -->
								<span
									v-for="pk in uniquePkPorts"
									:key="'pk-card-' + pk.key"
									:style="{
										left: `${pk.cardX}px`,
										top: `${pk.cardY}px`,
									}"
									class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-emerald-200/80 dark:border-emerald-800/80 transition-opacity duration-200"
									:class="
										pk.dimmed ? 'opacity-25' : 'opacity-100'
									"
								>
									1
								</span>
							</div>
						</div>

						<!-- Nota informativa opzionale -->
						<p
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>
					</div>

					<!-- SCENA 6: MATCHING RIGA-PER-RIGA JOIN (FASE 3.2) -->
					<div
						v-else-if="currentFrame.scene.kind === 'join-match'"
						class="space-y-3"
					>
						<!-- Intestazione sintetica JOIN -->
						<div class="flex items-center justify-between gap-2 flex-wrap">
							<span
								class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70"
							>
								{{ currentFrame.scene.joinLabel }}
							</span>
							<span
								v-if="currentFrame.scene.onLabel"
								class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-white/90 dark:bg-gray-900/90 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
							>
								{{ currentFrame.scene.onLabel }}
							</span>
						</div>

						<!-- Stage con overflow-x-auto esterno e relative min-w-full interno -->
						<div class="overflow-x-auto">
							<div ref="joinStageRef" class="relative min-w-full">
								<div
									class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_128px_minmax(0,1fr)] items-start gap-y-4"
								>
									<!-- Tabella Sinistra -->
									<div
										data-cw-join-card="left"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-emerald-500 shrink-0"
												/>
												<span>{{
													currentFrame.scene.leftTable.tableName
												}}</span>
												<span
													v-if="currentFrame.scene.leftTable.alias"
													class="px-1 rounded text-[9px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ currentFrame.scene.leftTable.alias }}
												</span>
											</span>
											<span
												v-if="currentFrame.scene.leftTable.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ currentFrame.scene.leftTable.role }}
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
															v-for="col in currentFrame.scene.leftTable.columns"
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
														v-for="row in currentFrame.scene.leftTable.rows"
														:key="row.id"
														:data-cw-join-row="`left:${row.id}`"
														:class="getJoinMatchRowClass(row.status)"
													>
														<td
															v-for="col in currentFrame.scene.leftTable.columns"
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

									<!-- Corridoio centrale dedicato (128px su md+) -->
									<div
										class="hidden md:block self-stretch pointer-events-none select-none"
									/>

									<!-- Tabella Destra -->
									<div
										data-cw-join-card="right"
										class="md:col-start-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{
													currentFrame.scene.rightTable.tableName
												}}</span>
												<span
													v-if="currentFrame.scene.rightTable.alias"
													class="px-1 rounded text-[9px] bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
												>
													{{ currentFrame.scene.rightTable.alias }}
												</span>
											</span>
											<span
												v-if="currentFrame.scene.rightTable.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ currentFrame.scene.rightTable.role }}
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
															v-for="col in currentFrame.scene.rightTable.columns"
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
														v-for="row in currentFrame.scene.rightTable.rows"
														:key="row.id"
														:data-cw-join-row="`right:${row.id}`"
														:class="getJoinMatchRowClass(row.status)"
													>
														<td
															v-for="col in currentFrame.scene.rightTable.columns"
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
												item.edge.state === 'dimmed'
													? undefined
													: '6 5'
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
												item.edge.state !== 'dimmed'
													? 'cw-edge-flow'
													: '',
											]"
										/>
										<circle
											v-if="
												item.edge.state !== 'dimmed' &&
												!prefersReducedMotion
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
							v-if="
								currentFrame.scene.outputRows &&
								currentFrame.scene.outputColumns
							"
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
										currentFrame.scene.outputTitle ||
										"Risultato JOIN"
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
												v-for="col in currentFrame.scene.outputColumns"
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
											v-for="(row, rIdx) in currentFrame.scene.outputRows"
											:key="rIdx"
											class="text-gray-800 dark:text-gray-200"
										>
											<td
												v-for="col in currentFrame.scene.outputColumns"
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
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>
					</div>

					<!-- SCENA 7: PIPELINE ESECUZIONE SQL & BUCKET GROUP BY / HAVING -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'execution-pipeline'
						"
						class="space-y-3"
					>
						<!-- Barra compatta 1..9 fasi esecuzione -->
						<div
							v-if="
								currentFrame.scene.pipelineSteps &&
								currentFrame.scene.pipelineSteps.length > 0
							"
							class="overflow-x-auto pb-1"
						>
							<div class="flex items-center gap-1.5 min-w-max">
								<template
									v-for="(st, sIdx) in currentFrame.scene.pipelineSteps"
									:key="`${st.step}-${st.clause}`"
								>
									<div
										class="px-2 py-1 rounded-lg border flex items-center gap-1.5 font-mono text-[10px]"
										:class="
											st.status === 'blocked'
												? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 font-bold'
												: st.status === 'highlight'
													? 'bg-emerald-600 border-emerald-600 text-white font-bold shadow-xs'
													: st.status === 'active'
														? 'bg-white dark:bg-gray-900 border-emerald-200 dark:border-emerald-800/70 text-gray-800 dark:text-gray-200 font-semibold'
														: 'bg-gray-100/70 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-600 opacity-50'
										"
									>
										<span
											class="inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold"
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
											class="px-1.5 py-0.2 rounded text-[9px]"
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
										v-if="
											sIdx <
											currentFrame.scene.pipelineSteps
												.length -
												1
										"
										:size="11"
										class="text-gray-400 dark:text-gray-600 shrink-0"
									/>
								</template>
							</div>
						</div>

						<!-- Griglia comparativa Ordine di Scrittura vs Ordine Reale di Esecuzione -->
						<div
							v-if="
								currentFrame.scene.orderComparison &&
								currentFrame.scene.orderComparison.length > 0
							"
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
						>
							<div
								class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
							>
								<span>Come la scrivi (Ordine SQL)</span>
								<span>Quando PostgreSQL la esegue (Step reale)</span>
							</div>
							<div
								class="divide-y divide-gray-100 dark:divide-gray-800/80"
							>
								<div
									v-for="row in currentFrame.scene.orderComparison"
									:key="`${row.writtenOrder}-${row.clause}`"
									class="px-3 py-2 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center transition-colors"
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
											Step {{ row.execStep }}
										</span>
									</div>
								</div>
							</div>
						</div>

						<!-- Blocco Errore SQLSTATE 42803 -->
						<div
							v-if="currentFrame.scene.errorBlock"
							class="rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-3.5 space-y-2"
						>
							<div
								class="flex items-center justify-between gap-2 flex-wrap"
							>
								<div class="flex items-center gap-2">
									<AlertTriangle
										:size="15"
										class="text-red-600 dark:text-red-400 shrink-0"
									/>
									<span
										class="font-mono text-[11px] font-bold text-red-800 dark:text-red-200"
									>
										{{
											currentFrame.scene.errorBlock
												.stageLabel
										}}
									</span>
								</div>
								<span
									class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
								>
									SQLSTATE
									{{ currentFrame.scene.errorBlock.sqlState }}
								</span>
							</div>
							<p
								class="font-mono text-[11px] px-2.5 py-1.5 rounded bg-white/80 dark:bg-gray-950/60 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
							>
								{{ currentFrame.scene.errorBlock.title }}
							</p>
							<p
								class="text-xs text-red-900 dark:text-red-100 leading-relaxed"
							>
								{{ currentFrame.scene.errorBlock.detail }}
							</p>
						</div>

						<!-- Tabella righe ingresso / filtro WHERE o NULL -->
						<div
							v-if="currentFrame.scene.inputStage"
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
						>
							<div
								class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 flex items-center justify-between gap-2 flex-wrap"
							>
								<span
									class="text-[11px] font-bold text-gray-800 dark:text-gray-200"
								>
									{{ currentFrame.scene.inputStage.title }}
								</span>
								<span
									v-if="
										currentFrame.scene.inputStage
											.filterBadge
									"
									class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200"
								>
									{{
										currentFrame.scene.inputStage
											.filterBadge
									}}
								</span>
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
												Stato
											</th>
											<th
												v-for="col in currentFrame.scene.inputStage.columns"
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
											v-for="r in currentFrame.scene.inputStage.rows"
											:key="r.id"
											:class="
												r.status === 'excluded'
													? 'bg-red-50/60 dark:bg-red-950/30 text-red-600/80 dark:text-red-400/80 line-through opacity-70'
													: r.status === 'kept'
														? 'bg-emerald-50/40 dark:bg-emerald-950/20 text-gray-800 dark:text-gray-100'
														: 'text-gray-700 dark:text-gray-300'
											"
										>
											<td class="px-2.5 py-1 whitespace-nowrap">
												<span
													v-if="r.status === 'excluded'"
													class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
												>
													<XCircle :size="10" />
													{{ r.badge || "Scartata" }}
												</span>
												<span
													v-else
													class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
												>
													<CheckCircle2 :size="10" />
													{{ r.badge || "Passa" }}
												</span>
											</td>
											<td
												v-for="col in currentFrame.scene.inputStage.columns"
												:key="col"
												class="px-2.5 py-1 whitespace-nowrap"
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

						<!-- Griglia Bucket GROUP BY + Aggregazioni + HAVING -->
						<div
							v-if="currentFrame.scene.bucketsStage"
							class="space-y-2"
						>
							<div
								class="flex items-center justify-between gap-2 flex-wrap"
							>
								<span
									class="text-[11px] font-bold text-gray-700 dark:text-gray-200"
								>
									{{ currentFrame.scene.bucketsStage.title }}
								</span>
								<span
									v-if="
										currentFrame.scene.bucketsStage
											.havingBadge
									"
									class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800/60"
								>
									{{
										currentFrame.scene.bucketsStage
											.havingBadge
									}}
								</span>
							</div>

							<div
								class="grid gap-2.5"
								:class="
									currentFrame.scene.bucketsStage.buckets
										.length === 1
										? 'grid-cols-1'
										: 'grid-cols-1 md:grid-cols-2'
								"
							>
								<div
									v-for="b in currentFrame.scene.bucketsStage.buckets"
									:key="b.id"
									class="rounded-xl border p-3 flex flex-col justify-between gap-2"
									:class="
										b.status === 'rejected'
											? 'border-dashed border-2 border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/25 opacity-70'
											: b.status === 'accepted'
												? 'border-emerald-300 dark:border-emerald-700 bg-white dark:bg-gray-900 shadow-xs'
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
										<span
											v-if="b.status === 'accepted'"
											class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
										>
											<CheckCircle2 :size="10" />
											{{ b.statusBadge || "Ammesso" }}
										</span>
										<span
											v-else-if="b.status === 'rejected'"
											class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
										>
											<XCircle :size="10" />
											{{
												b.statusBadge ||
												"Scartato da HAVING"
											}}
										</span>
									</div>

									<div
										class="space-y-1 font-mono text-[10px]"
									>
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

									<div
										v-if="b.aggregates.length > 0"
										class="flex flex-wrap gap-1.5 pt-1 border-t border-gray-100 dark:border-gray-800"
									>
										<span
											v-for="(ag, aIdx) in b.aggregates"
											:key="aIdx"
											class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold"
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
								</div>
							</div>
						</div>

						<!-- Mini-tabella Risultato finale opzionale -->
						<div
							v-if="
								currentFrame.scene.outputRows &&
								currentFrame.scene.outputColumns
							"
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
										{{
											currentFrame.scene.outputTitle ||
											"Risultato Finale"
										}}
									</span>
								</div>
								<div
									v-if="currentFrame.scene.outputBadges"
									class="flex items-center gap-1"
								>
									<span
										v-for="badge in currentFrame.scene.outputBadges"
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
												v-for="col in currentFrame.scene.outputColumns"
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
											v-for="(row, rIdx) in currentFrame.scene.outputRows"
											:key="rIdx"
											class="text-gray-800 dark:text-gray-200"
										>
											<td
												v-for="col in currentFrame.scene.outputColumns"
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

						<!-- Nota informativa opzionale -->
						<p
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>
					</div>
				</div>
			</Transition>

			<!-- Didascalia pulita -->
			<p
				class="text-xs text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200/80 dark:border-gray-800/80"
			>
				{{ currentFrame.caption }}
			</p>
		</div>

		<!-- Controlli Lavagna: Indietro / Pallini / Avanti -->
		<div
			class="px-4 py-2.5 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2"
		>
			<button
				@click="goPrev"
				:disabled="isFirst"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
			>
				<ArrowLeft :size="13" />
				<span>Indietro</span>
			</button>

			<!-- Pallini cliccabili -->
			<div class="flex items-center gap-1.5">
				<button
					v-for="(_, idx) in frames"
					:key="idx"
					@click="emit('update:frameIndex', idx)"
					:title="`Vai allo step ${idx + 1}`"
					class="h-2 rounded-full transition-all cursor-pointer"
					:class="
						idx === frameIndex
							? 'w-6 bg-emerald-500'
							: 'w-2 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-500'
					"
				/>
			</div>

			<button
				v-if="!isLast"
				@click="goNext"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
			>
				<span>Avanti</span>
				<ArrowRight :size="13" />
			</button>

			<button
				v-else
				@click="replay"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
			>
				<RotateCcw :size="13" />
				<span>Rivedi</span>
			</button>
		</div>
	</div>
</template>

<style scoped>
.wb-fade-enter-active,
.wb-fade-leave-active {
	transition:
		opacity 0.18s ease,
		transform 0.18s ease;
}
.wb-fade-enter-from {
	opacity: 0;
	transform: translateY(4px);
}
.wb-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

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
