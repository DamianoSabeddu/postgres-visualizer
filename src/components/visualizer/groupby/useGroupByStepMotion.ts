import { nextTick, onBeforeUnmount, ref, watch, type Ref } from "vue";
import { useStepTimers } from "../../../composables/useStepTimers";
import type { BucketItem, LabeledRow, PlayerPhaseId } from "./types";

const MAX_FLIP_ROWS = 30;

export const isFlatPhase = (phase: PlayerPhaseId): boolean =>
	phase === "from" || phase === "where";

export const isBucketPhase = (phase: PlayerPhaseId): boolean =>
	phase === "groupby" ||
	phase === "aggregates" ||
	phase === "having" ||
	phase === "result";

export function useGroupByStepMotion(params: {
	stageRef: Ref<HTMLElement | null>;
	getActivePhase: () => PlayerPhaseId;
	getIsPlaying: () => boolean;
	getDirection: () => "forward" | "back";
	getAllRows: () => LabeledRow[];
	getPassedRows: () => LabeledRow[];
	getBuckets: () => BucketItem[];
	getExecutionId: () => number;
	getReducedMotion: () => boolean;
	onPhaseDone: (phase: PlayerPhaseId) => void;
}) {
	const {
		stageRef,
		getActivePhase,
		getIsPlaying,
		getDirection,
		getAllRows,
		getPassedRows,
		getBuckets,
		getExecutionId,
		getReducedMotion,
		onPhaseDone,
	} = params;

	const { scheduleTimer, scheduleRaf, clearAll } = useStepTimers();

	const renderedPhase = ref<PlayerPhaseId>(getActivePhase());
	const isFlipActive = ref(false);
	const whereScannedCount = ref(0);
	const revealedAggCount = ref(0);
	const evaluatedHavingCount = ref(0);

	// Token monotonico per invalidare subito qualsiasi FLIP async su clic rapidi o nuova esecuzione
	let runToken = 0;

	const clearInlineFlipStyles = () => {
		const stage = stageRef.value;
		if (!stage) return;
		stage.querySelectorAll<HTMLElement>("[data-gb-row-id]").forEach((el) => {
			el.style.transition = "";
			el.style.transform = "";
			el.style.zIndex = "";
			el.style.willChange = "";
			el.classList.remove("gbl-flying-row");
		});
	};

	const abortMotion = (resetStyles = true) => {
		runToken += 1;
		clearAll();
		if (resetStyles) {
			clearInlineFlipStyles();
			isFlipActive.value = false;
		}
	};

	const schedulePhaseCompletion = (
		phase: PlayerPhaseId,
		delayMs: number,
		token: number,
	) => {
		if (!getIsPlaying()) return;
		scheduleTimer(() => {
			if (token !== runToken || !getIsPlaying()) return;
			onPhaseDone(phase);
		}, delayMs);
	};

	const runPhaseChoreography = (phase: PlayerPhaseId, token: number) => {
		if (token !== runToken) return;
		const allRows = getAllRows();
		const buckets = getBuckets();
		const reducedMotion = getReducedMotion();

		if (phase === "from") {
			whereScannedCount.value = 0;
			revealedAggCount.value = 0;
			evaluatedHavingCount.value = 0;
			schedulePhaseCompletion("from", reducedMotion ? 650 : 1250, token);
			return;
		}

		if (phase === "where") {
			revealedAggCount.value = 0;
			evaluatedHavingCount.value = 0;
			const total = allRows.length;
			if (reducedMotion || total === 0) {
				whereScannedCount.value = total;
				schedulePhaseCompletion("where", 700, token);
				return;
			}
			whereScannedCount.value = 0;
			const stepMs = Math.min(170, Math.max(75, Math.floor(1100 / total)));
			allRows.forEach((_, idx) => {
				scheduleTimer(() => {
					if (token !== runToken) return;
					whereScannedCount.value = idx + 1;
				}, 140 + idx * stepMs);
			});
			const totalScanMs = 140 + total * stepMs + 850;
			schedulePhaseCompletion("where", totalScanMs, token);
			return;
		}

		if (phase === "groupby") {
			whereScannedCount.value = allRows.length;
			revealedAggCount.value = 0;
			evaluatedHavingCount.value = 0;
			schedulePhaseCompletion("groupby", reducedMotion ? 650 : 950, token);
			return;
		}

		if (phase === "aggregates") {
			whereScannedCount.value = allRows.length;
			evaluatedHavingCount.value = 0;
			const totalBuckets = buckets.length;
			if (reducedMotion || totalBuckets === 0) {
				revealedAggCount.value = totalBuckets;
				schedulePhaseCompletion("aggregates", 700, token);
				return;
			}
			revealedAggCount.value = 0;
			const stepMs = Math.min(
				440,
				Math.max(220, Math.floor(1400 / totalBuckets)),
			);
			buckets.forEach((_, idx) => {
				scheduleTimer(() => {
					if (token !== runToken) return;
					revealedAggCount.value = idx + 1;
				}, 180 + idx * stepMs);
			});
			schedulePhaseCompletion(
				"aggregates",
				180 + totalBuckets * stepMs + 850,
				token,
			);
			return;
		}

		if (phase === "having") {
			whereScannedCount.value = allRows.length;
			revealedAggCount.value = buckets.length;
			const totalBuckets = buckets.length;
			if (reducedMotion || totalBuckets === 0) {
				evaluatedHavingCount.value = totalBuckets;
				schedulePhaseCompletion("having", 750, token);
				return;
			}
			evaluatedHavingCount.value = 0;
			const stepMs = Math.min(
				480,
				Math.max(240, Math.floor(1500 / totalBuckets)),
			);
			buckets.forEach((_, idx) => {
				scheduleTimer(() => {
					if (token !== runToken) return;
					evaluatedHavingCount.value = idx + 1;
				}, 200 + idx * stepMs);
			});
			schedulePhaseCompletion(
				"having",
				200 + totalBuckets * stepMs + 950,
				token,
			);
			return;
		}

		// phase === "result"
		whereScannedCount.value = allRows.length;
		revealedAggCount.value = buckets.length;
		evaluatedHavingCount.value = buckets.length;
		schedulePhaseCompletion("result", 450, token);
	};

	const runFlipTransition = async (nextPhase: PlayerPhaseId, token: number) => {
		const stage = stageRef.value;
		const passedRows = getPassedRows();
		if (
			!stage ||
			getReducedMotion() ||
			passedRows.length === 0 ||
			passedRows.length > MAX_FLIP_ROWS
		) {
			clearInlineFlipStyles();
			isFlipActive.value = false;
			renderedPhase.value = nextPhase;
			runPhaseChoreography(nextPhase, token);
			return;
		}

		// 1. FIRST: cattura rettangoli visivi correnti (anche a mezz'aria su clic rapidi)
		const firstRects = new Map<string, DOMRect>();
		stage.querySelectorAll<HTMLElement>("[data-gb-row-id]").forEach((el) => {
			const id = el.dataset.gbRowId;
			if (id) firstRects.set(id, el.getBoundingClientRect());
		});

		isFlipActive.value = true;

		// 2. LAST: commuta layout e attendi il commit DOM (senza <Transition mode="out-in">)
		renderedPhase.value = nextPhase;
		await nextTick();
		if (token !== runToken) return;

		clearInlineFlipStyles();

		const newEls = Array.from(
			stage.querySelectorAll<HTMLElement>("[data-gb-row-id]"),
		);
		if (newEls.length === 0 || firstRects.size === 0) {
			isFlipActive.value = false;
			runPhaseChoreography(nextPhase, token);
			return;
		}

		const isReverse = isFlatPhase(nextPhase) || getDirection() === "back";
		const durationMs = isReverse ? 860 : 1220;
		const staggerMs = Math.min(
			isReverse ? 70 : 110,
			Math.max(35, Math.floor(650 / Math.max(1, newEls.length))),
		);

		const rowOrder = new Map<string, number>();
		passedRows.forEach((r, idx) => rowOrder.set(r.rowKey, idx));

		// 3. INVERT
		const animatedItems: { el: HTMLElement; order: number }[] = [];
		for (const el of newEls) {
			const id = el.dataset.gbRowId;
			if (!id) continue;
			const first = firstRects.get(id);
			if (!first) continue;

			const last = el.getBoundingClientRect();
			const dx = first.left + first.width / 2 - (last.left + last.width / 2);
			const dy = first.top - last.top;

			if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;

			el.style.transition = "none";
			el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
			el.style.zIndex = "30";
			el.style.willChange = "transform";
			el.classList.add("gbl-flying-row");

			animatedItems.push({
				el,
				order: rowOrder.get(id) ?? animatedItems.length,
			});
		}

		if (animatedItems.length === 0) {
			isFlipActive.value = false;
			runPhaseChoreography(nextPhase, token);
			return;
		}

		// Reflow forzato + doppio rAF per agganciare sempre la transizione GPU
		void stage.offsetHeight;

		const maxOrder = animatedItems.reduce(
			(max, item) => Math.max(max, item.order),
			0,
		);
		const totalFlightMs = durationMs + maxOrder * staggerMs + 80;

		if (nextPhase === "groupby") {
			revealedAggCount.value = 0;
			evaluatedHavingCount.value = 0;
		}

		scheduleRaf(() => {
			if (token !== runToken) return;
			scheduleRaf(() => {
				if (token !== runToken) return;
				// 4. PLAY
				for (const { el, order } of animatedItems) {
					const delay = order * staggerMs;
					el.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, box-shadow 320ms ease`;
					el.style.transform = "translate3d(0, 0, 0)";
				}

				scheduleTimer(() => {
					if (token !== runToken) return;
					clearInlineFlipStyles();
					isFlipActive.value = false;
					runPhaseChoreography(nextPhase, token);
				}, totalFlightMs);
			});
		});
	};

	watch(
		() => [getActivePhase(), getExecutionId()] as const,
		([nextPhase, nextExec], prev) => {
			const prevPhase = prev?.[0];
			const prevExec = prev?.[1];

			if (prevExec !== undefined && nextExec !== prevExec) {
				abortMotion(true);
				renderedPhase.value = nextPhase;
				return;
			}

			const shouldFlip =
				prevPhase !== undefined &&
				((isFlatPhase(prevPhase) && isBucketPhase(nextPhase)) ||
					(isBucketPhase(prevPhase) && isFlatPhase(nextPhase)));

			abortMotion(!shouldFlip);
			const token = runToken;

			if (shouldFlip) {
				void runFlipTransition(nextPhase, token);
				return;
			}

			renderedPhase.value = nextPhase;
			runPhaseChoreography(nextPhase, token);
		},
		{ immediate: true },
	);

	watch(getIsPlaying, (playing) => {
		if (!playing) {
			clearAll();
			if (isFlipActive.value) {
				clearInlineFlipStyles();
				isFlipActive.value = false;
			}
			if (renderedPhase.value === "where") {
				whereScannedCount.value = getAllRows().length;
			} else if (renderedPhase.value === "aggregates") {
				revealedAggCount.value = getBuckets().length;
			} else if (renderedPhase.value === "having") {
				revealedAggCount.value = getBuckets().length;
				evaluatedHavingCount.value = getBuckets().length;
			}
			return;
		}

		abortMotion(true);
		const token = runToken;
		const phase = getActivePhase();
		renderedPhase.value = phase;
		runPhaseChoreography(phase, token);
	});

	watch(getReducedMotion, (reduced) => {
		if (reduced) {
			abortMotion(true);
			renderedPhase.value = getActivePhase();
			whereScannedCount.value = getAllRows().length;
			revealedAggCount.value = getBuckets().length;
			evaluatedHavingCount.value = getBuckets().length;
		}
	});

	onBeforeUnmount(() => {
		abortMotion(true);
	});

	return {
		renderedPhase,
		isFlipActive,
		whereScannedCount,
		revealedAggCount,
		evaluatedHavingCount,
	};
}
