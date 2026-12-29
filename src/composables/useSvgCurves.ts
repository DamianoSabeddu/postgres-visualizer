import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from "vue";

export interface Point2D {
	x: number;
	y: number;
}

export function evalCubicBezier(
	x1: number,
	y1: number,
	cx1: number,
	cy1: number,
	cx2: number,
	cy2: number,
	x2: number,
	y2: number,
	t: number,
): Point2D {
	const u = 1 - t;
	const tt = t * t;
	const uu = u * u;
	const uuu = uu * u;
	const ttt = tt * t;
	return {
		x: uuu * x1 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x2,
		y: uuu * y1 + 3 * uu * t * cy1 + 3 * u * tt * cy2 + ttt * y2,
	};
}

export function computeSpreadOffset(
	index: number,
	count: number,
	stepPx: number,
): number {
	return count > 1 ? (index - (count - 1) / 2) * stepPx : 0;
}

export function buildHorizontalBezier(
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	minControlDx = 32,
	controlRatio = 0.45,
) {
	const dir = x2 >= x1 ? 1 : -1;
	const dx = Math.max(Math.abs(x2 - x1) * controlRatio, minControlDx);
	const cx1 = x1 + dir * dx;
	const cx2 = x2 - dir * dx;

	return {
		forwardPath: `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`,
		reversePath: `M ${x2} ${y2} C ${cx2} ${y2}, ${cx1} ${y1}, ${x1} ${y1}`,
		midpoint: evalCubicBezier(x1, y1, cx1, y1, cx2, y2, x2, y2, 0.5),
	};
}

export function buildVerticalBezier(
	x1: number,
	y1: number,
	x2: number,
	y2: number,
) {
	const cy = (y1 + y2) / 2;

	return {
		forwardPath: `M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}`,
		reversePath: `M ${x2} ${y2} C ${x2} ${cy}, ${x1} ${cy}, ${x1} ${y1}`,
		midpoint: evalCubicBezier(x1, y1, x1, cy, x2, cy, x2, y2, 0.5),
	};
}

export function useResizeRecompute(
	containerRef: Ref<HTMLElement | null>,
	computeFn: () => void,
) {
	let resizeObserver: ResizeObserver | null = null;
	let rafId: number | null = null;

	const scheduleRecompute = () => {
		nextTick(() => {
			if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
				cancelAnimationFrame(rafId);
			}
			if (typeof requestAnimationFrame === "undefined") {
				computeFn();
				return;
			}
			rafId = requestAnimationFrame(() => {
				rafId = null;
				computeFn();
			});
		});
	};

	watch(containerRef, (el) => {
		resizeObserver?.disconnect();
		resizeObserver = null;
		if (el && typeof ResizeObserver !== "undefined") {
			resizeObserver = new ResizeObserver(() => {
				scheduleRecompute();
			});
			resizeObserver.observe(el);
			scheduleRecompute();
		}
	});

	onMounted(() => {
		scheduleRecompute();
	});

	onBeforeUnmount(() => {
		resizeObserver?.disconnect();
		resizeObserver = null;
		if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
	});

	return {
		scheduleRecompute,
	};
}
