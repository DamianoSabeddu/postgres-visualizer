import { computed, nextTick, ref, watch, type Ref } from "vue";
import type { FlowRow, WhiteboardFrame } from "../../../../curriculum/types";
import { useStepTimers } from "../../../../composables/useStepTimers";
import { currentLocale } from "../../../../i18n";
import {
	BASE_DURATION_MS,
	buildTimingVars,
	CLEANUP_MARGIN_MS,
	DEFAULT_TIMING_VARS,
	INFO_COL_KEY,
	mergeOrderedKeys,
	resolveEffectiveTableFlow,
	type EffectiveTableFlow,
	type MagicFlowCol,
	type MagicFlowRow,
	type MagicMoveKind,
	type MagicPhase,
	type MagicPulseTone,
	type MagicTimingVars,
	type NavDirection,
} from "./tableFlowResolver";

export interface UseTableFlowMagicMoveOptions {
	frames: Ref<WhiteboardFrame[]>;
	frameIndex: Ref<number>;
	direction: Ref<NavDirection>;
	reducedMotion: Ref<boolean>;
	rootRef: Ref<HTMLElement | null>;
}

export function useTableFlowMagicMove(options: UseTableFlowMagicMoveOptions) {
	const { scheduleTimer, scheduleRaf, clearAll } = useStepTimers();

	const mmPhase = ref<MagicPhase>("idle");
	const mmRenderCols = ref<MagicFlowCol[]>([]);
	const mmRenderRows = ref<MagicFlowRow[]>([]);
	const mmActiveMeta = ref<EffectiveTableFlow | null>(null);
	const mmTimingVars = ref<MagicTimingVars>({ ...DEFAULT_TIMING_VARS });
	const mmPulseCycle = ref(0);

	const readCssSpeedScale = (): number => {
		if (typeof window === "undefined" || !options.rootRef.value) return 1;
		const raw = window
			.getComputedStyle(options.rootRef.value)
			.getPropertyValue("--mm-speed-scale")
			.trim();
		const parsed = Number.parseFloat(raw);
		return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;
	};

	const settleTableFlow = (snapshot: EffectiveTableFlow | null) => {
		clearAll();
		mmPhase.value = "idle";
		mmActiveMeta.value = snapshot;
		if (!snapshot) {
			mmRenderCols.value = [];
			mmRenderRows.value = [];
			return;
		}
		mmRenderCols.value = snapshot.columns.map((col) => {
			const basis =
				snapshot.colBasisMap[col.key] ?? 100 / snapshot.columns.length;
			return {
				...col,
				state: "staying",
				basisFrom: basis,
				basisTo: basis,
			};
		});
		mmRenderRows.value = snapshot.rows.map((row) => ({
			key: row.id,
			data: row,
			state: "staying",
			pulse: null,
			pulsingCells: {},
		}));
	};

	const runTableFlowMagicMove = (
		fromSnapshot: EffectiveTableFlow,
		toSnapshot: EffectiveTableFlow,
		direction: NavDirection,
	) => {
		clearAll();

		// Scarta immediatamente eventuali vecchi nodi exiting rimasti da clic rapidi
		mmRenderCols.value = mmRenderCols.value.filter(
			(c) => c.state !== "exiting",
		);
		mmRenderRows.value = mmRenderRows.value.filter(
			(r) => r.state !== "exiting",
		);

		const dirScale = direction === "back" ? 0.6 : 1;
		const speedScale = readCssSpeedScale();
		const effectiveScale = options.reducedMotion.value
			? 0
			: speedScale * dirScale;

		if (effectiveScale <= 0) {
			settleTableFlow(toSnapshot);
			return;
		}

		const prevColKeys = fromSnapshot.columns.map((c) => c.key);
		const nextColKeys = toSnapshot.columns.map((c) => c.key);
		const prevColByKey = new Map(
			fromSnapshot.columns.map((c) => [c.key, c]),
		);
		const nextColByKey = new Map(toSnapshot.columns.map((c) => [c.key, c]));

		const mergedCols = mergeOrderedKeys(prevColKeys, nextColKeys);
		const hasColEntering = mergedCols.some((c) => c.state === "entering");
		const hasColExiting = mergedCols.some((c) => c.state === "exiting");
		const hasColAxisChange = hasColEntering || hasColExiting;

		const prevRowKeys = fromSnapshot.rows.map((r) => r.id);
		const nextRowKeys = toSnapshot.rows.map((r) => r.id);
		const prevRowById = new Map(fromSnapshot.rows.map((r) => [r.id, r]));
		const nextRowById = new Map(toSnapshot.rows.map((r) => [r.id, r]));

		const mergedRows = mergeOrderedKeys(prevRowKeys, nextRowKeys);
		const hasRowEntering = mergedRows.some((r) => r.state === "entering");
		const hasRowExiting = mergedRows.some((r) => r.state === "exiting");
		const hasRowAxisChange = hasRowEntering || hasRowExiting;

		const kind: MagicMoveKind =
			hasRowAxisChange && hasColAxisChange
				? "double"
				: hasRowAxisChange
					? "single-row"
					: hasColAxisChange
						? "single-col"
						: "cell-only";

		const cleanupDelayMs =
			Math.round(BASE_DURATION_MS[kind] * effectiveScale) +
			CLEANUP_MARGIN_MS;

		mmTimingVars.value = buildTimingVars(kind, direction, {
			hasRowEntering,
			hasRowExiting,
			hasColEntering,
			hasColExiting,
		});
		mmActiveMeta.value = toSnapshot;

		const nextRenderCols: MagicFlowCol[] = mergedCols.map(
			({ key, state }) => {
				const src =
					state === "exiting"
						? prevColByKey.get(key)!
						: nextColByKey.get(key)!;
				const basisFrom =
					state === "entering"
						? 0
						: (fromSnapshot.colBasisMap[key] ?? 0);
				const basisTo =
					state === "exiting"
						? 0
						: (toSnapshot.colBasisMap[key] ?? 0);
				return {
					...src,
					state,
					basisFrom,
					basisTo,
				};
			},
		);

		const nextRenderRows: MagicFlowRow[] = mergedRows.map(
			({ key, state }) => {
				const prevRow = prevRowById.get(key);
				const nextRow = nextRowById.get(key);

				if (state === "exiting" && prevRow) {
					return {
						key,
						data: prevRow,
						state: "exiting",
						pulse: null,
						pulsingCells: {},
					};
				}

				const targetRow = nextRow!;
				// Preserva valori e ctid delle colonne uscenti sulle righe staying finché sfumano
				const mergedCells: Record<string, string> = prevRow
					? { ...prevRow.cells, ...targetRow.cells }
					: { ...targetRow.cells };
				const preserveInfo =
					hasColExiting && !nextColByKey.has(INFO_COL_KEY) && prevRow;

				const mergedData: FlowRow = {
					...targetRow,
					ctid:
						targetRow.ctid ??
						(preserveInfo ? prevRow.ctid : undefined),
					prevCtid:
						targetRow.prevCtid ??
						(preserveInfo ? prevRow.prevCtid : undefined),
					cells: mergedCells,
				};

				let pulse: MagicPulseTone | null = null;
				const pulsingCells: Record<string, MagicPulseTone> = {};

				if (state === "entering") {
					pulse =
						targetRow.status === "updated"
							? "amber"
							: targetRow.status === "deleted"
								? "red"
								: "emerald";
				} else if (prevRow) {
					if (prevRow.status !== targetRow.status) {
						if (
							targetRow.status === "matched" ||
							targetRow.status === "inserted"
						) {
							pulse = "emerald";
						} else if (targetRow.status === "updated") {
							pulse = "amber";
						} else if (targetRow.status === "deleted") {
							pulse = "red";
						}
					}

					for (const col of toSnapshot.columns) {
						if (col.isInfo) {
							if (
								prevRow.ctid !== targetRow.ctid ||
								prevRow.prevCtid !== targetRow.prevCtid
							) {
								pulsingCells[INFO_COL_KEY] =
									targetRow.status === "updated"
										? "amber"
										: "emerald";
							}
							continue;
						}
						const hasNewDiff = Boolean(
							targetRow.changedCells?.[col.key] &&
								(prevRow.changedCells?.[col.key]?.after !==
									targetRow.changedCells?.[col.key]?.after ||
									prevRow.changedCells?.[col.key]?.before !==
										targetRow.changedCells?.[col.key]
											?.before),
						);
						const valChanged =
							prevRow.cells[col.key] !== targetRow.cells[col.key];
						if (hasNewDiff || valChanged) {
							pulsingCells[col.key] =
								targetRow.status === "updated" || hasNewDiff
									? "amber"
									: "emerald";
						}
					}
				}

				return {
					key,
					data: mergedData,
					state,
					pulse,
					pulsingCells,
				};
			},
		);

		if (kind === "cell-only") {
			mmRenderCols.value = nextRenderCols;
			mmRenderRows.value = nextRenderRows;
			mmPulseCycle.value += 1;
			mmPhase.value = "active";
			scheduleTimer(() => {
				settleTableFlow(toSnapshot);
			}, cleanupDelayMs);
			return;
		}

		// Fase 'prepare': posiziona entering a 0fr/0% e exiting allo stato di partenza senza transizione
		mmPhase.value = "prepare";
		mmRenderCols.value = nextRenderCols;
		mmRenderRows.value = nextRenderRows;

		// nextTick + doppio requestAnimationFrame per garantire il paint iniziale prima della transizione
		nextTick(() => {
			scheduleRaf(() => {
				scheduleRaf(() => {
					mmPulseCycle.value += 1;
					mmPhase.value = "active";
					scheduleTimer(() => {
						settleTableFlow(toSnapshot);
					}, cleanupDelayMs);
				});
			});
		});
	};

	let lastFramesRef: WhiteboardFrame[] | null = null;
	let lastFrameIdx = -1;
	let lastSettledTableFlow: EffectiveTableFlow | null = null;

	watch(
		() => [options.frames.value, options.frameIndex.value] as const,
		([newFrames, newIdx]) => {
			const isConceptSwitch =
				lastFramesRef !== null && lastFramesRef !== newFrames;
			const isInitial = lastFramesRef === null;
			const nextResolved = resolveEffectiveTableFlow(newFrames, newIdx);

			// Se questo componente sta uscendo verso un altro scene.kind, congela lo snapshot durante il leave
			if (!nextResolved) {
				if (isInitial) {
					settleTableFlow(null);
				}
				return;
			}

			if (isInitial || isConceptSwitch) {
				settleTableFlow(nextResolved);
			} else if (newIdx !== lastFrameIdx) {
				const dir: NavDirection =
					newIdx < lastFrameIdx ? "back" : "forward";
				if (
					lastSettledTableFlow &&
					lastSettledTableFlow.tableName === nextResolved.tableName
				) {
					runTableFlowMagicMove(
						lastSettledTableFlow,
						nextResolved,
						dir,
					);
				} else {
					settleTableFlow(nextResolved);
				}
			} else {
				settleTableFlow(nextResolved);
			}

			lastFramesRef = newFrames;
			lastFrameIdx = newIdx;
			lastSettledTableFlow = nextResolved;
		},
		{ immediate: true },
	);

	watch(options.reducedMotion, (reduced) => {
		if (reduced && mmPhase.value !== "idle") {
			settleTableFlow(mmActiveMeta.value);
		}
	});

	watch(currentLocale, () => {
		const refreshed = resolveEffectiveTableFlow(
			options.frames.value,
			options.frameIndex.value,
		);
		if (refreshed) {
			settleTableFlow(refreshed);
			lastSettledTableFlow = refreshed;
		}
	});

	const mmTableInlineStyle = computed<Record<string, string>>(() => {
		const v = mmTimingVars.value;
		const minWidth = mmActiveMeta.value?.minWidthPx ?? 320;
		return {
			minWidth: `${minWidth}px`,
			"--mm-dir-scale": options.direction.value === "back" ? "0.6" : "1",
			"--mm-row-exit-fade-delay": `${v.rowExitFadeDelay}ms`,
			"--mm-row-exit-fade-dur": `${v.rowExitFadeDur}ms`,
			"--mm-row-exit-collapse-delay": `${v.rowExitCollapseDelay}ms`,
			"--mm-row-exit-collapse-dur": `${v.rowExitCollapseDur}ms`,
			"--mm-row-enter-expand-delay": `${v.rowEnterExpandDelay}ms`,
			"--mm-row-enter-expand-dur": `${v.rowEnterExpandDur}ms`,
			"--mm-row-enter-fade-delay": `${v.rowEnterFadeDelay}ms`,
			"--mm-row-enter-fade-dur": `${v.rowEnterFadeDur}ms`,
			"--mm-col-exit-fade-delay": `${v.colExitFadeDelay}ms`,
			"--mm-col-exit-fade-dur": `${v.colExitFadeDur}ms`,
			"--mm-col-exit-collapse-delay": `${v.colExitCollapseDelay}ms`,
			"--mm-col-exit-collapse-dur": `${v.colExitCollapseDur}ms`,
			"--mm-col-enter-expand-delay": `${v.colEnterExpandDelay}ms`,
			"--mm-col-enter-expand-dur": `${v.colEnterExpandDur}ms`,
			"--mm-col-enter-fade-delay": `${v.colEnterFadeDelay}ms`,
			"--mm-col-enter-fade-dur": `${v.colEnterFadeDur}ms`,
			"--mm-col-stay-delay": `${v.colStayDelay}ms`,
			"--mm-col-stay-dur": `${v.colStayDur}ms`,
		};
	});

	const getFlowRowClass = (status: FlowRow["status"]) => {
		switch (status) {
			case "matched":
				return "bg-emerald-100/90 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium border-l-emerald-500 dark:border-l-emerald-400 border-b-emerald-300/80 dark:border-b-emerald-500/35 shadow-[inset_0_1px_0_rgba(110,231,183,0.75)] dark:shadow-[inset_0_1px_0_rgba(16,185,129,0.35)]";
			case "inserted":
				return "bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-50 font-medium border-l-emerald-500 dark:border-l-emerald-400 border-b-emerald-300/80 dark:border-b-emerald-500/35";
			case "updated":
				return "bg-amber-50/95 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100 border-l-amber-500 dark:border-l-amber-400 border-b-amber-200/80 dark:border-b-amber-800/60";
			case "deleted":
				return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-l-red-500 dark:border-l-red-400 border-b-red-200/80 dark:border-b-red-900/60 opacity-75 line-through";
			case "dimmed":
				return "text-slate-500 dark:text-slate-400 border-l-transparent border-b-gray-100 dark:border-b-gray-800/70 opacity-45";
			default:
				return "text-gray-800 dark:text-gray-200 border-l-transparent border-b-gray-100 dark:border-b-gray-800/70";
		}
	};

	const getColSlotStyle = (col: MagicFlowCol) => {
		const basis = mmPhase.value === "prepare" ? col.basisFrom : col.basisTo;
		return {
			flexBasis: `${basis.toFixed(3)}%`,
		};
	};

	const getColSlotClass = (col: MagicFlowCol) => {
		if (col.state === "exiting") {
			return mmPhase.value === "active"
				? "mm-col-exiting mm-col-collapsed"
				: "mm-col-exiting mm-col-expanded";
		}
		if (col.state === "entering") {
			return mmPhase.value === "prepare"
				? "mm-col-entering mm-col-collapsed"
				: "mm-col-entering mm-col-expanded";
		}
		return "mm-col-staying mm-col-expanded";
	};

	const getRowShellClass = (row: MagicFlowRow) => {
		if (row.state === "exiting") {
			return mmPhase.value === "active"
				? "mm-row-exiting mm-row-collapsed"
				: "mm-row-exiting mm-row-expanded";
		}
		if (row.state === "entering") {
			return mmPhase.value === "prepare"
				? "mm-row-entering mm-row-collapsed"
				: "mm-row-entering mm-row-expanded";
		}
		return "mm-row-staying mm-row-expanded";
	};

	const getRowPulseClass = (row: MagicFlowRow) => {
		if (mmPhase.value !== "active" || !row.pulse) return "";
		if (row.pulse === "amber") return "mm-pulse-amber";
		if (row.pulse === "red") return "mm-pulse-red";
		return "mm-pulse-emerald";
	};

	const getCellPulseClass = (row: MagicFlowRow, colKey: string) => {
		if (mmPhase.value !== "active") return "";
		const tone = row.pulsingCells[colKey];
		if (!tone) return "";
		if (tone === "amber") return "mm-cell-pulse-amber";
		if (tone === "red") return "mm-cell-pulse-red";
		return "mm-cell-pulse-emerald";
	};

	const getColHeaderClass = (col: MagicFlowCol) => {
		if (col.isInfo) {
			return "text-gray-400 dark:text-gray-500";
		}
		if (col.highlight === "filtered") {
			return "bg-violet-50/75 dark:bg-violet-950/35 text-violet-700 dark:text-violet-300 shadow-[inset_0_-2px_0_rgba(139,92,246,0.72)] dark:shadow-[inset_0_-2px_0_rgba(167,139,250,0.75)]";
		}
		if (col.highlight === "selected" || col.highlight === "added") {
			return "bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_-2px_0_rgba(16,185,129,0.7)] dark:shadow-[inset_0_-2px_0_rgba(52,211,153,0.7)]";
		}
		if (col.highlight === "dimmed") {
			return "text-gray-400/80 dark:text-slate-500";
		}
		return "text-gray-500 dark:text-gray-400";
	};

	const getCellBgClass = (row: FlowRow, col: MagicFlowCol) => {
		if (col.isInfo || col.highlight === "filtered") return "";
		if (col.highlight === "added") {
			return "bg-emerald-100/70 dark:bg-emerald-500/20 font-semibold text-emerald-900 dark:text-emerald-100";
		}
		if (
			mmActiveMeta.value?.isColumnProjection &&
			row.status === "matched" &&
			col.highlight === "selected"
		) {
			return "bg-emerald-200/55 dark:bg-emerald-400/20 font-semibold text-emerald-950 dark:text-emerald-50";
		}
		return "";
	};

	return {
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
	};
}
