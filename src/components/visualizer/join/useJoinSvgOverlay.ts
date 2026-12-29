import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import { useReducedMotion } from "../../../composables/useReducedMotion";
import {
	buildHorizontalBezier,
	computeSpreadOffset,
	useResizeRecompute,
} from "../../../composables/useSvgCurves";
import type {
	ComputedJoinEdge,
	ComputedNullStub,
	JoinPortPoint,
	ResolvedJoinStep,
	SpotlightSets,
	StepMatchingResult,
} from "./types";

export function useJoinSvgOverlay(params: {
	stageContainerRef: Ref<HTMLElement | null>;
	currentStep: ComputedRef<ResolvedJoinStep | null>;
	stepMatching: ComputedRef<StepMatchingResult>;
	spotlightSets: ComputedRef<SpotlightSets>;
	watchSources: () => unknown[];
}) {
	const {
		stageContainerRef,
		currentStep,
		stepMatching,
		spotlightSets,
		watchSources,
	} = params;

	const { prefersReducedMotion } = useReducedMotion();
	const computedEdges = ref<ComputedJoinEdge[]>([]);
	const computedNullStubs = ref<ComputedNullStub[]>([]);

	const computeSvgGeometry = () => {
		const container = stageContainerRef.value;
		const step = currentStep.value;
		if (!container || !step) {
			computedEdges.value = [];
			computedNullStubs.value = [];
			return;
		}

		const cRect = container.getBoundingClientRect();
		if (cRect.width === 0 || cRect.height === 0) {
			computedEdges.value = [];
			computedNullStubs.value = [];
			return;
		}

		const leftCard = container.querySelector<HTMLElement>('[data-jv-card="left"]');
		const rightCard = container.querySelector<HTMLElement>('[data-jv-card="right"]');
		if (!leftCard || !rightCard) {
			computedEdges.value = [];
			computedNullStubs.value = [];
			return;
		}

		const lCardRect = leftCard.getBoundingClientRect();
		const rCardRect = rightCard.getBoundingClientRect();

		// Su mobile le card sono impilate verticalmente: non disegnare archi orizzontali
		if (rCardRect.left <= lCardRect.right + 20) {
			computedEdges.value = [];
			computedNullStubs.value = [];
			return;
		}

		const portXLeft = lCardRect.right - cRect.left;
		const portXRight = rCardRect.left - cRect.left;
		const corridorMidX = (portXLeft + portXRight) / 2;

		const pairs = stepMatching.value.pairs;
		const spotlight = spotlightSets.value;

		const outByLeft = new Map<number, string[]>();
		const inByRight = new Map<number, string[]>();
		for (const p of pairs) {
			const lList = outByLeft.get(p.leftIndex) ?? [];
			lList.push(p.id);
			outByLeft.set(p.leftIndex, lList);

			const rList = inByRight.get(p.rightIndex) ?? [];
			rList.push(p.id);
			inByRight.set(p.rightIndex, rList);
		}

		const nextEdges: ComputedJoinEdge[] = [];

		for (const pair of pairs) {
			const lRowEl = container.querySelector<HTMLElement>(
				`[data-jv-row="left:${pair.leftIndex}"]`,
			);
			const rRowEl = container.querySelector<HTMLElement>(
				`[data-jv-row="right:${pair.rightIndex}"]`,
			);
			if (!lRowEl || !rRowEl) continue;

			const lRect = lRowEl.getBoundingClientRect();
			const rRect = rRowEl.getBoundingClientRect();

			const baseY1 = lRect.top + lRect.height / 2 - cRect.top;
			const baseY2 = rRect.top + rRect.height / 2 - cRect.top;

			const lList = outByLeft.get(pair.leftIndex) ?? [pair.id];
			const lPos = Math.max(lList.indexOf(pair.id), 0);
			const lSpread = computeSpreadOffset(
				lPos,
				lList.length,
				Math.min(4, 10 / lList.length),
			);

			const rList = inByRight.get(pair.rightIndex) ?? [pair.id];
			const rPos = Math.max(rList.indexOf(pair.id), 0);
			const rSpread = computeSpreadOffset(
				rPos,
				rList.length,
				Math.min(4, 10 / rList.length),
			);

			const y1 = baseY1 + lSpread;
			const y2 = baseY2 + rSpread;

			// Ferma la curva 6px prima di entrambi i port dot così punta e pallino non si toccano mai
			const pathX1 = portXLeft + 6;
			const pathX2 = portXRight - 6;
			const { forwardPath: d } = buildHorizontalBezier(
				pathX1,
				y1,
				pathX2,
				y2,
				26,
				0.46,
			);

			const isCross = pair.kind === "cross";
			const isInSpotlight = spotlight.edgeIds.has(pair.id);
			const isCrossIdle = isCross && !spotlight.active;
			const highlighted = spotlight.active && isInSpotlight;
			const dimmed = spotlight.active && !isInSpotlight;
			const showParticle =
				!prefersReducedMotion.value &&
				!dimmed &&
				!isCrossIdle &&
				(highlighted || !isCross);

			nextEdges.push({
				pair,
				d,
				portX1: portXLeft,
				portY1: baseY1,
				portX2: portXRight,
				portY2: baseY2,
				highlighted,
				dimmed,
				isCrossIdle,
				showParticle,
			});
		}

		// Stub per righe preservate con NULL (LEFT / RIGHT / FULL)
		const nextStubs: ComputedNullStub[] = [];

		stepMatching.value.leftStatuses.forEach((status, lIdx) => {
			if (status !== "preserved-null") return;
			const lRowEl = container.querySelector<HTMLElement>(
				`[data-jv-row="left:${lIdx}"]`,
			);
			if (!lRowEl) return;
			const lRect = lRowEl.getBoundingClientRect();
			const y = lRect.top + lRect.height / 2 - cRect.top;
			const startX = portXLeft + 6;
			const endX = Math.max(startX + 12, corridorMidX - 28);
			const highlighted = spotlight.active && spotlight.leftIndices.has(lIdx);
			const dimmed = spotlight.active && !highlighted;

			nextStubs.push({
				key: `null-left-${lIdx}`,
				side: "left",
				rowIndex: lIdx,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXLeft,
				portY: y,
				pillX: corridorMidX + 8,
				pillY: y,
				highlighted,
				dimmed,
			});
		});

		stepMatching.value.rightStatuses.forEach((status, rIdx) => {
			if (status !== "preserved-null") return;
			const rRowEl = container.querySelector<HTMLElement>(
				`[data-jv-row="right:${rIdx}"]`,
			);
			if (!rRowEl) return;
			const rRect = rRowEl.getBoundingClientRect();
			const y = rRect.top + rRect.height / 2 - cRect.top;
			const startX = portXRight - 6;
			const endX = Math.min(startX - 12, corridorMidX + 28);
			const highlighted = spotlight.active && spotlight.rightIndices.has(rIdx);
			const dimmed = spotlight.active && !highlighted;

			nextStubs.push({
				key: `null-right-${rIdx}`,
				side: "right",
				rowIndex: rIdx,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXRight,
				portY: y,
				pillX: corridorMidX - 8,
				pillY: y,
				highlighted,
				dimmed,
			});
		});

		computedEdges.value = nextEdges;
		computedNullStubs.value = nextStubs;
	};

	const { scheduleRecompute } = useResizeRecompute(
		stageContainerRef,
		computeSvgGeometry,
	);

	watch(
		() => [...watchSources(), prefersReducedMotion.value],
		() => {
			scheduleRecompute();
		},
		{ deep: true, immediate: true },
	);

	const uniqueLeftPorts = computed<[number, JoinPortPoint][]>(() => {
		const map = new Map<number, JoinPortPoint>();
		for (const e of computedEdges.value) {
			const existing = map.get(e.pair.leftIndex);
			if (
				!existing ||
				(e.highlighted && !existing.highlighted) ||
				(!e.dimmed && existing.dimmed)
			) {
				map.set(e.pair.leftIndex, {
					x: e.portX1,
					y: e.portY1,
					highlighted: e.highlighted,
					dimmed: e.dimmed || e.isCrossIdle,
					isCross: e.pair.kind === "cross",
				});
			}
		}
		return Array.from(map.entries());
	});

	const uniqueRightPorts = computed<[number, JoinPortPoint][]>(() => {
		const map = new Map<number, JoinPortPoint>();
		for (const e of computedEdges.value) {
			const existing = map.get(e.pair.rightIndex);
			if (
				!existing ||
				(e.highlighted && !existing.highlighted) ||
				(!e.dimmed && existing.dimmed)
			) {
				map.set(e.pair.rightIndex, {
					x: e.portX2,
					y: e.portY2,
					highlighted: e.highlighted,
					dimmed: e.dimmed || e.isCrossIdle,
					isCross: e.pair.kind === "cross",
				});
			}
		}
		return Array.from(map.entries());
	});

	return {
		computedEdges,
		computedNullStubs,
		uniqueLeftPorts,
		uniqueRightPorts,
	};
}
