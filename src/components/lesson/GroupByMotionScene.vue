<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
	ArrowDown,
	ArrowRight,
	CheckCircle2,
	Crown,
	Filter,
	Layers,
	Sparkles,
	Table,
	XCircle,
} from "lucide-vue-next";
import type {
	GroupByMotionBucket,
	GroupByMotionCategory,
	GroupByMotionMode,
	GroupByMotionRow,
	GroupByMotionSceneData,
	OrderClauseItem,
	OrderFunnelStep,
} from "../../data/lessons";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const emit = defineEmits<{
	(e: "flip-active", active: boolean): void;
}>();

const stageRef = ref<HTMLElement | null>(null);
const renderedMode = ref<GroupByMotionMode>(props.scene.mode);
const isFlipActive = ref(false);

// --- STATO ANIMAZIONI SEQUENZIALI ---
// Concetto 1 (Aggregazioni)
const scannedIdx = ref(-1);
const liveCountAll = ref(0);
const liveCountPromo = ref(0);
const liveNullSkipped = ref(0);
const liveMaxValue = ref<number | null>(null);
const liveMaxRowId = ref<string | null>(null);
const maxHistory = ref<string[]>([]);
const countTickSeq = ref(0);
const maxTickSeq = ref(0);
const promoTickSeq = ref(0);

// Concetto 2 (GROUP BY Step 3 · accensione pill per bucket)
const revealedCalcCount = ref(0);

// Concetto 3 (HAVING Step 2 · ispezione sequenziale un bucket alla volta)
const inspectingBucketIdx = ref(-1);
const evaluatedBucketCount = ref(0);

// Concetto 4 (Ordine SQL · stagger sequenziale e link hover)
const revealedOrderSteps = ref(0);
const revealedFunnelSteps = ref(0);
const hoveredExecStep = ref<number | null>(null);

// --- REGISTRO TIMER / RAF PER INTERROMPIBILITÀ TOTALE ---
const activeTimers = new Set<ReturnType<typeof setTimeout>>();
const activeRafs = new Set<number>();

const scheduleTimer = (fn: () => void, ms: number) => {
	const id = setTimeout(() => {
		activeTimers.delete(id);
		fn();
	}, ms);
	activeTimers.add(id);
	return id;
};

const scheduleRaf = (fn: () => void) => {
	const id = requestAnimationFrame(() => {
		activeRafs.delete(id);
		fn();
	});
	activeRafs.add(id);
	return id;
};

const setFlipState = (active: boolean) => {
	if (isFlipActive.value !== active) {
		isFlipActive.value = active;
		emit("flip-active", active);
	}
};

const clearInlineFlipStyles = () => {
	const stage = stageRef.value;
	if (!stage) return;
	const els = stage.querySelectorAll<HTMLElement>("[data-gbm-row-id]");
	els.forEach((el) => {
		el.style.transition = "";
		el.style.transform = "";
		el.style.zIndex = "";
		el.style.willChange = "";
		el.classList.remove("gbm-flying-row");
	});
};

const clearAllMotion = (resetFlipStyles = true) => {
	for (const id of activeTimers) clearTimeout(id);
	activeTimers.clear();
	for (const id of activeRafs) cancelAnimationFrame(id);
	activeRafs.clear();
	if (resetFlipStyles) {
		clearInlineFlipStyles();
		setFlipState(false);
	}
};

// --- HELPERS VISIVI ---
const rowsById = computed(() => {
	const map = new Map<string, GroupByMotionRow>();
	for (const r of props.scene.rows) map.set(r.id, r);
	return map;
});

const bucketsList = computed<GroupByMotionBucket[]>(
	() => props.scene.buckets ?? [],
);

const acceptedBuckets = computed<GroupByMotionBucket[]>(() =>
	bucketsList.value.filter((b) => b.passesHaving),
);

const getBucketRows = (bucket: GroupByMotionBucket): GroupByMotionRow[] =>
	bucket.rowIds
		.map((id) => rowsById.value.get(id))
		.filter((r): r is GroupByMotionRow => Boolean(r));

const getCategoryBadgeClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-100/90 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border-sky-300/80 dark:border-sky-700/70";
		case "Hardware":
			return "bg-amber-100/90 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 border-amber-300/80 dark:border-amber-700/70";
		case "Servizi":
			return "bg-purple-100/90 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200 border-purple-300/80 dark:border-purple-700/70";
	}
};

const getCategoryDotClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-500 dark:bg-sky-400";
		case "Hardware":
			return "bg-amber-500 dark:bg-amber-400";
		case "Servizi":
			return "bg-purple-500 dark:bg-purple-400";
	}
};

const getCategoryBucketHeaderClass = (cat: GroupByMotionCategory) => {
	switch (cat) {
		case "Software":
			return "bg-sky-50/85 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/60";
		case "Hardware":
			return "bg-amber-50/85 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/60";
		case "Servizi":
			return "bg-purple-50/85 dark:bg-purple-950/40 border-purple-200/80 dark:border-purple-800/60";
	}
};

const isAggMode = computed(
	() =>
		renderedMode.value === "agg-table" ||
		renderedMode.value === "agg-count" ||
		renderedMode.value === "agg-max" ||
		renderedMode.value === "agg-null-count",
);

const isGroupByMode = computed(
	() =>
		renderedMode.value === "groupby-source" ||
		renderedMode.value === "groupby-split" ||
		renderedMode.value === "groupby-calc",
);

const isHavingMode = computed(
	() =>
		renderedMode.value === "having-ready" ||
		renderedMode.value === "having-gate" ||
		renderedMode.value === "having-result",
);

const isOrderMode = computed(
	() =>
		renderedMode.value === "order-compare" ||
		renderedMode.value === "order-recap",
);

const writtenOrderClauses = computed<OrderClauseItem[]>(() =>
	[...(props.scene.orderClauses ?? [])].sort(
		(a, b) => a.writtenOrder - b.writtenOrder,
	),
);

const execOrderClauses = computed<OrderClauseItem[]>(() =>
	[...(props.scene.orderClauses ?? [])].sort(
		(a, b) => a.execStep - b.execStep,
	),
);

const getOrderAccentBadgeClass = (accent: OrderClauseItem["accent"]) => {
	switch (accent) {
		case "amber":
			return "bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700";
		case "rose":
			return "bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700";
		case "purple":
			return "bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border-purple-300 dark:border-purple-700";
		case "sky":
			return "bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700";
		case "emerald":
			return "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700";
		default:
			return "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700";
	}
};

const getFunnelBarClass = (accent: OrderFunnelStep["accent"]) => {
	switch (accent) {
		case "rose":
			return "bg-rose-100/90 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200";
		case "emerald":
			return "bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200";
		case "purple":
			return "bg-purple-100/90 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800 text-purple-900 dark:text-purple-200";
		case "amber":
			return "bg-amber-100/90 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200";
		case "sky":
			return "bg-sky-100/90 dark:bg-sky-950/60 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200";
		default:
			return "bg-gray-100 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200";
	}
};

const isBucketLayoutMode = (mode: GroupByMotionMode) =>
	mode === "groupby-split" || mode === "groupby-calc";

const leaderRow = computed(() =>
	liveMaxRowId.value ? rowsById.value.get(liveMaxRowId.value) ?? null : null,
);

// --- ESECUZIONE ANIMAZIONI SEQUENZIALI PER MODE ---
const startSequentialMode = (mode: GroupByMotionMode) => {
	const rows = props.scene.rows;
	const buckets = props.scene.buckets ?? [];

	// Reset stato
	scannedIdx.value = -1;
	liveCountAll.value = 0;
	liveCountPromo.value = 0;
	liveNullSkipped.value = 0;
	liveMaxValue.value = null;
	liveMaxRowId.value = null;
	maxHistory.value = [];
	revealedCalcCount.value = 0;
	inspectingBucketIdx.value = -1;
	evaluatedBucketCount.value = 0;
	revealedOrderSteps.value = 0;
	revealedFunnelSteps.value = 0;
	hoveredExecStep.value = null;

	if (mode === "agg-count") {
		if (props.reducedMotion) {
			scannedIdx.value = rows.length - 1;
			liveCountAll.value = rows.length;
			return;
		}
		const stepMs = props.direction === "back" ? 320 : 500;
		rows.forEach((_, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				liveCountAll.value = idx + 1;
				countTickSeq.value += 1;
			}, 220 + idx * stepMs);
		});
		return;
	}

	if (mode === "agg-max") {
		if (props.reducedMotion) {
			let bestVal = -Infinity;
			let bestId: string | null = null;
			const hist: string[] = [];
			for (const r of rows) {
				if (r.importo > bestVal) {
					bestVal = r.importo;
					bestId = r.id;
					hist.push(r.importoLabel);
				}
			}
			scannedIdx.value = rows.length - 1;
			liveMaxValue.value = bestVal === -Infinity ? null : bestVal;
			liveMaxRowId.value = bestId;
			maxHistory.value = hist;
			return;
		}
		const stepMs = props.direction === "back" ? 340 : 520;
		let runningMax = -Infinity;
		rows.forEach((row, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				if (row.importo > runningMax) {
					runningMax = row.importo;
					liveMaxValue.value = row.importo;
					liveMaxRowId.value = row.id;
					maxHistory.value = [...maxHistory.value, row.importoLabel];
					maxTickSeq.value += 1;
				}
			}, 220 + idx * stepMs);
		});
		return;
	}

	if (mode === "agg-null-count") {
		if (props.reducedMotion) {
			scannedIdx.value = rows.length - 1;
			liveCountAll.value = rows.length;
			liveCountPromo.value = rows.filter(
				(r) => r.codicePromo !== null,
			).length;
			liveNullSkipped.value = rows.filter(
				(r) => r.codicePromo === null,
			).length;
			return;
		}
		const stepMs = props.direction === "back" ? 340 : 520;
		let promoCount = 0;
		let nullCount = 0;
		rows.forEach((row, idx) => {
			scheduleTimer(() => {
				scannedIdx.value = idx;
				liveCountAll.value = idx + 1;
				countTickSeq.value += 1;
				if (row.codicePromo !== null) {
					promoCount += 1;
					liveCountPromo.value = promoCount;
					promoTickSeq.value += 1;
				} else {
					nullCount += 1;
					liveNullSkipped.value = nullCount;
				}
			}, 220 + idx * stepMs);
		});
		return;
	}

	if (mode === "groupby-calc") {
		if (props.reducedMotion) {
			revealedCalcCount.value = buckets.length;
			return;
		}
		const stepMs = props.direction === "back" ? 340 : 560;
		buckets.forEach((_, idx) => {
			scheduleTimer(() => {
				revealedCalcCount.value = idx + 1;
			}, 240 + idx * stepMs);
		});
		return;
	}

	if (mode === "having-gate") {
		if (props.reducedMotion) {
			inspectingBucketIdx.value = -1;
			evaluatedBucketCount.value = buckets.length;
			return;
		}
		const groupMs = props.direction === "back" ? 600 : 950;
		const inspectLeadMs = Math.round(groupMs * 0.45);
		buckets.forEach((_, idx) => {
			scheduleTimer(() => {
				inspectingBucketIdx.value = idx;
			}, 220 + idx * groupMs);

			scheduleTimer(() => {
				evaluatedBucketCount.value = idx + 1;
				if (idx === buckets.length - 1) {
					inspectingBucketIdx.value = -1;
				}
			}, 220 + idx * groupMs + inspectLeadMs);
		});
		return;
	}

	if (mode === "having-result") {
		inspectingBucketIdx.value = -1;
		evaluatedBucketCount.value = buckets.length;
		return;
	}

	if (mode === "order-compare") {
		const total = props.scene.orderClauses?.length ?? 0;
		if (props.reducedMotion) {
			revealedOrderSteps.value = total;
			return;
		}
		const stepMs = props.direction === "back" ? 140 : 250;
		for (let i = 0; i < total; i++) {
			scheduleTimer(() => {
				revealedOrderSteps.value = i + 1;
			}, 160 + i * stepMs);
		}
		return;
	}

	if (mode === "order-recap") {
		const total = props.scene.funnelSteps?.length ?? 0;
		if (props.reducedMotion) {
			revealedFunnelSteps.value = total;
			return;
		}
		const stepMs = props.direction === "back" ? 130 : 230;
		for (let i = 0; i < total; i++) {
			scheduleTimer(() => {
				revealedFunnelSteps.value = i + 1;
			}, 160 + i * stepMs);
		}
	}
};

// --- VOLO FLIP REALE (groupby-source <-> groupby-split / groupby-calc) ---
const runGroupByFlip = async (nextMode: GroupByMotionMode) => {
	const stage = stageRef.value;
	if (!stage || props.reducedMotion) {
		clearAllMotion(true);
		renderedMode.value = nextMode;
		startSequentialMode(nextMode);
		return;
	}

	// 1. FIRST: misura le posizioni reali correnti (anche a mezz'aria su clic rapidi)
	const firstRects = new Map<string, DOMRect>();
	stage.querySelectorAll<HTMLElement>("[data-gbm-row-id]").forEach((el) => {
		const id = el.dataset.gbmRowId;
		if (id) firstRects.set(id, el.getBoundingClientRect());
	});

	// Cancella timer/rAF pendenti ma mantieni controllo su flip state
	clearAllMotion(false);
	setFlipState(true);

	// 2. LAST: aggiorna layout target e attendi il commit DOM
	renderedMode.value = nextMode;
	await nextTick();

	// Pulisci SEMPRE eventuali transition/transform inline residui PRIMA di leggere i DOMRect di Last
	clearInlineFlipStyles();

	const newEls = Array.from(
		stage.querySelectorAll<HTMLElement>("[data-gbm-row-id]"),
	);
	if (newEls.length === 0 || firstRects.size === 0) {
		setFlipState(false);
		startSequentialMode(nextMode);
		return;
	}

	const isReverse = nextMode === "groupby-source" || props.direction === "back";
	const durationMs = isReverse ? 1008 : 1550; // 1550ms avanti, ~0.65x indietro
	const staggerMs = isReverse ? 98 : 150;

	// Ordine stabile basato sull'ordine delle righe sorgente
	const rowOrderIndex = new Map<string, number>();
	props.scene.rows.forEach((r, idx) => rowOrderIndex.set(r.id, idx));

	// 3. INVERT: posiziona i nodi al rettangolo First senza transizione
	const animatedItems: { el: HTMLElement; order: number }[] = [];
	for (const el of newEls) {
		const id = el.dataset.gbmRowId;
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
		el.classList.add("gbm-flying-row");

		animatedItems.push({
			el,
			order: rowOrderIndex.get(id) ?? animatedItems.length,
		});
	}

	if (animatedItems.length === 0) {
		setFlipState(false);
		startSequentialMode(nextMode);
		return;
	}

	// Reflow forzato + doppio requestAnimationFrame per agganciare sempre la transizione GPU
	void stage.offsetHeight;

	const maxOrder = animatedItems.reduce(
		(max, item) => Math.max(max, item.order),
		0,
	);
	const totalFlightMs = durationMs + maxOrder * staggerMs + 80;

	// Se salto diretto da groupby-source a groupby-calc, mantieni i pill spenti durante il volo
	if (nextMode === "groupby-calc") {
		revealedCalcCount.value = 0;
	}

	scheduleRaf(() => {
		scheduleRaf(() => {
			// 4. PLAY: rilascia verso la destinazione naturale
			for (const { el, order } of animatedItems) {
				const delay = order * staggerMs;
				el.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, box-shadow 360ms ease`;
				el.style.transform = "translate3d(0, 0, 0)";
			}

			scheduleTimer(() => {
				clearInlineFlipStyles();
				setFlipState(false);
				if (nextMode === "groupby-calc") {
					startSequentialMode("groupby-calc");
				}
			}, totalFlightMs);
		});
	});
};

// --- WATCH CAMBIO STEP / REDUCED MOTION ---
watch(
	() => props.scene.mode,
	(nextMode, prevMode) => {
		if (!prevMode) {
			renderedMode.value = nextMode;
			startSequentialMode(nextMode);
			return;
		}

		// Trigger FLIP selettivo: solo cambio reale sorgente <-> bucket
		const shouldFlip =
			(prevMode === "groupby-source" && isBucketLayoutMode(nextMode)) ||
			(isBucketLayoutMode(prevMode) && nextMode === "groupby-source");

		if (shouldFlip) {
			void runGroupByFlip(nextMode);
			return;
		}

		clearAllMotion(true);
		renderedMode.value = nextMode;
		startSequentialMode(nextMode);
	},
	{ immediate: true },
);

watch(
	() => props.reducedMotion,
	(reduced) => {
		if (reduced) {
			clearAllMotion(true);
			renderedMode.value = props.scene.mode;
			startSequentialMode(props.scene.mode);
		}
	},
);

onBeforeUnmount(() => {
	clearAllMotion(true);
});

const getBucketHavingState = (
	bucket: GroupByMotionBucket,
	idx: number,
): "idle" | "inspecting" | "accepted" | "rejected" => {
	if (renderedMode.value === "having-ready") return "idle";
	if (renderedMode.value === "having-result") {
		return bucket.passesHaving ? "accepted" : "rejected";
	}
	if (idx < evaluatedBucketCount.value) {
		return bucket.passesHaving ? "accepted" : "rejected";
	}
	if (idx === inspectingBucketIdx.value) return "inspecting";
	return "idle";
};
</script>

<template>
	<div
		ref="stageRef"
		class="gbm-root space-y-3"
		:class="isFlipActive ? 'overflow-visible' : ''"
	>
		<!-- ================================================================= -->
		<!-- CONCETTO 1: AGGREGAZIONI (SCANSIONE RIGA PER RIGA)                -->
		<!-- ================================================================= -->
		<div
			v-if="isAggMode"
			class="grid gap-3 items-start"
			:class="
				renderedMode === 'agg-table'
					? 'grid-cols-1'
					: 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_225px]'
			"
		>
			<!-- Tabella sorgente vendite (6 righe completate) -->
			<div
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
			>
				<div
					class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
				>
					<span
						class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
					>
						<Table :size="13" class="text-emerald-500 shrink-0" />
						<span>{{ scene.tableName }}</span>
					</span>
					<span
						class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
					>
						{{ scene.rows.length }} righe
					</span>
				</div>

				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400"
							>
								<th class="px-3 py-1.5 font-semibold w-10">#</th>
								<th class="px-3 py-1.5 font-semibold">
									categoria
								</th>
								<th class="px-3 py-1.5 font-semibold">
									agente
								</th>
								<th
									class="px-3 py-1.5 font-semibold transition-colors duration-300"
									:class="
										renderedMode === 'agg-max'
											? 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
											: ''
									"
								>
									importo
								</th>
								<th
									class="px-3 py-1.5 font-semibold transition-colors duration-300"
									:class="
										renderedMode === 'agg-null-count'
											? 'bg-sky-100/80 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300'
											: ''
									"
								>
									codice_promo
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(row, idx) in scene.rows"
								:key="row.id"
								class="gbm-scan-row"
								:class="[
									renderedMode === 'agg-count' &&
									idx === scannedIdx
										? 'bg-emerald-100/95 dark:bg-emerald-500/25 text-slate-900 dark:text-emerald-50 font-semibold shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
										: renderedMode === 'agg-count' &&
											  idx < scannedIdx
											? 'bg-emerald-50/60 dark:bg-emerald-950/25 text-slate-800 dark:text-emerald-100/90 shadow-[inset_3px_0_0_rgba(16,185,129,0.45)]'
											: renderedMode === 'agg-max' &&
												  liveMaxRowId === row.id
												? 'bg-amber-100/95 dark:bg-amber-500/25 text-amber-950 dark:text-amber-50 font-semibold shadow-[inset_3px_0_0_#f59e0b] dark:shadow-[inset_3px_0_0_#fbbf24]'
												: renderedMode === 'agg-max' &&
													  idx === scannedIdx
													? 'bg-slate-100/90 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 shadow-[inset_3px_0_0_#64748b]'
													: renderedMode ===
																'agg-null-count' &&
														  idx <= scannedIdx &&
														  row.codicePromo !==
																null
														? 'bg-emerald-100/85 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
														: renderedMode ===
																	'agg-null-count' &&
															  idx <=
																	scannedIdx &&
															  row.codicePromo ===
																	null
															? 'bg-slate-50/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 opacity-65 shadow-[inset_3px_0_0_#94a3b8]'
															: 'text-gray-800 dark:text-gray-200',
								]"
							>
								<td class="px-3 py-2 whitespace-nowrap">
									<span class="inline-flex items-center gap-1">
										<ArrowRight
											v-if="
												renderedMode !== 'agg-table' &&
												idx === scannedIdx
											"
											:size="11"
											class="shrink-0"
											:class="
												renderedMode === 'agg-max'
													? 'text-amber-600 dark:text-amber-400'
													: 'text-emerald-600 dark:text-emerald-400'
											"
										/>
										<span>{{ row.id }}</span>
									</span>
								</td>
								<td class="px-3 py-2 whitespace-nowrap">
									<span
										class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold"
										:class="
											getCategoryBadgeClass(row.categoria)
										"
									>
										<span
											class="w-1.5 h-1.5 rounded-full shrink-0"
											:class="
												getCategoryDotClass(
													row.categoria,
												)
											"
										/>
										<span>{{ row.categoria }}</span>
									</span>
								</td>
								<td class="px-3 py-2 whitespace-nowrap">
									{{ row.agente }}
								</td>
								<td
									class="px-3 py-2 whitespace-nowrap transition-colors duration-300"
									:class="
										renderedMode === 'agg-max' &&
										liveMaxRowId === row.id
											? 'text-amber-900 dark:text-amber-200 font-bold'
											: ''
									"
								>
									<span class="inline-flex items-center gap-1.5">
										<span>{{ row.importoLabel }}</span>
										<span
											v-if="
												renderedMode === 'agg-max' &&
												liveMaxRowId === row.id
											"
											class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200/90 dark:bg-amber-800/80 text-amber-900 dark:text-amber-100"
										>
											<Crown :size="9" />
											MAX
										</span>
									</span>
								</td>
								<td class="px-3 py-2 whitespace-nowrap">
									<span
										v-if="row.codicePromo === null"
										class="inline-flex items-center gap-1.5"
									>
										<span
											class="px-1.5 py-0.5 rounded text-[10px] font-bold italic bg-sky-100/90 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
										>
											NULL
										</span>
										<span
											v-if="
												renderedMode ===
													'agg-null-count' &&
												idx <= scannedIdx
											"
											class="text-[9px] font-sans font-semibold text-slate-500 dark:text-slate-400"
										>
											saltata
										</span>
									</span>
									<span
										v-else
										class="inline-flex items-center gap-1.5"
									>
										<span>{{ row.codicePromo }}</span>
										<span
											v-if="
												renderedMode ===
													'agg-null-count' &&
												idx <= scannedIdx
											"
											class="px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-emerald-200/80 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200"
										>
											+1
										</span>
									</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			<!-- Pannello Contatore Live (COUNT / MAX / NULL) -->
			<div
				v-if="renderedMode !== 'agg-table'"
				class="rounded-xl border bg-white/95 dark:bg-gray-900/95 shadow-xs p-3.5 space-y-3 shrink-0"
				:class="
					renderedMode === 'agg-max'
						? 'border-amber-300/80 dark:border-amber-700/70'
						: 'border-emerald-300/80 dark:border-emerald-700/70'
				"
			>
				<!-- Modalità COUNT(*) -->
				<template v-if="renderedMode === 'agg-count'">
					<div class="flex items-center justify-between gap-2">
						<span
							class="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
						>
							COUNT(*)
						</span>
						<span
							class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
						>
							{{ Math.max(0, scannedIdx + 1) }}/{{
								scene.rows.length
							}}
						</span>
					</div>
					<div
						class="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/45 border border-emerald-200/80 dark:border-emerald-800/60 py-4 text-center"
					>
						<div
							:key="`cnt-${countTickSeq}`"
							class="gbm-tick-pop font-mono text-3xl font-extrabold text-emerald-700 dark:text-emerald-300"
						>
							{{ liveCountAll }}
						</div>
						<p
							class="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 mt-1"
						>
							righe contate
						</p>
					</div>
					<p
						class="text-[11px] text-gray-600 dark:text-gray-400 leading-snug"
					>
						Ogni riga scansionata aggiunge
						<strong class="font-mono text-emerald-700 dark:text-emerald-300"
							>+1</strong
						>
						al risultato finale.
					</p>
				</template>

				<!-- Modalità MAX(importo) -->
				<template v-else-if="renderedMode === 'agg-max'">
					<div class="flex items-center justify-between gap-2">
						<span
							class="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300"
						>
							<Crown :size="12" />
							<span>MAX(importo)</span>
						</span>
						<span
							class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
						>
							{{ Math.max(0, scannedIdx + 1) }}/{{
								scene.rows.length
							}}
						</span>
					</div>
					<div
						class="rounded-lg bg-amber-50/90 dark:bg-amber-950/45 border border-amber-200/80 dark:border-amber-800/60 py-3.5 px-2 text-center"
					>
						<div
							:key="`max-${maxTickSeq}`"
							class="gbm-tick-pop font-mono text-2xl font-extrabold text-amber-700 dark:text-amber-300"
						>
							{{
								liveMaxValue !== null
									? liveMaxValue.toFixed(2)
									: "—"
							}}
						</div>
						<p
							v-if="leaderRow"
							class="font-mono text-[10px] text-amber-800/80 dark:text-amber-200/80 mt-1"
						>
							Leader: #{{ leaderRow.id }} · {{ leaderRow.agente }}
						</p>
					</div>
					<div
						v-if="maxHistory.length > 0"
						class="space-y-1 text-[10px] font-mono"
					>
						<span class="text-gray-400 dark:text-gray-500"
							>Aggiornamenti:</span
						>
						<div
							class="flex items-center flex-wrap gap-1 text-amber-700 dark:text-amber-300 font-semibold"
						>
							<template
								v-for="(val, hIdx) in maxHistory"
								:key="val"
							>
								<span>{{ val }}</span>
								<ArrowRight
									v-if="hIdx < maxHistory.length - 1"
									:size="10"
									class="opacity-60"
								/>
							</template>
						</div>
					</div>
				</template>

				<!-- Modalità COUNT(*) vs COUNT(codice_promo) -->
				<template v-else-if="renderedMode === 'agg-null-count'">
					<div class="flex items-center justify-between gap-2">
						<span
							class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100"
						>
							Confronto NULL
						</span>
						<span
							class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
						>
							{{ Math.max(0, scannedIdx + 1) }}/{{
								scene.rows.length
							}}
						</span>
					</div>

					<div class="grid grid-cols-2 gap-2">
						<div
							class="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 p-2.5 text-center"
						>
							<div
								:key="`nc-all-${countTickSeq}`"
								class="gbm-tick-pop font-mono text-2xl font-extrabold text-emerald-700 dark:text-emerald-300"
							>
								{{ liveCountAll }}
							</div>
							<div
								class="font-mono text-[9px] font-semibold text-emerald-800/80 dark:text-emerald-200/80 mt-0.5"
							>
								COUNT(*)
							</div>
						</div>
						<div
							class="rounded-lg bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 p-2.5 text-center"
						>
							<div
								:key="`nc-pr-${promoTickSeq}`"
								class="gbm-tick-pop font-mono text-2xl font-extrabold text-sky-700 dark:text-sky-300"
							>
								{{ liveCountPromo }}
							</div>
							<div
								class="font-mono text-[9px] font-semibold text-sky-800/80 dark:text-sky-200/80 mt-0.5"
							>
								COUNT(promo)
							</div>
						</div>
					</div>

					<p
						class="text-[11px] text-gray-600 dark:text-gray-400 leading-snug"
					>
						Celle <code class="font-mono text-sky-600 dark:text-sky-400">NULL</code>
						saltate:
						<strong class="font-mono text-gray-900 dark:text-gray-100">{{
							liveNullSkipped
						}}</strong>
					</p>
				</template>
			</div>
		</div>

		<!-- ================================================================= -->
		<!-- CONCETTO 2: GROUP BY (TABELLA UNICA <-> VOLO FLIP NEI 3 BUCKET)   -->
		<!-- ================================================================= -->
		<div
			v-else-if="isGroupByMode"
			class="space-y-3"
			:class="isFlipActive ? 'overflow-visible' : ''"
		>
			<!-- Stato A: Tabella sorgente unica (groupby-source) -->
			<div
				v-if="renderedMode === 'groupby-source'"
				class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs"
				:class="isFlipActive ? 'overflow-visible' : 'overflow-hidden'"
			>
				<div
					class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 rounded-t-xl"
				>
					<span
						class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
					>
						<Table :size="13" class="text-emerald-500 shrink-0" />
						<span>{{ scene.tableName }}</span>
					</span>
					<span
						class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
					>
						{{ scene.rows.length }} righe in 1 tabella
					</span>
				</div>

				<div class="p-2.5 space-y-1.5">
					<div
						class="grid grid-cols-[44px_minmax(0,1.2fr)_minmax(0,1fr)_96px] gap-2 px-3 py-1 font-mono text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-800"
					>
						<span>#</span>
						<span>categoria</span>
						<span>agente</span>
						<span class="text-right">importo</span>
					</div>

					<div
						v-for="row in scene.rows"
						:key="row.id"
						:data-gbm-row-id="row.id"
						class="relative grid grid-cols-[44px_minmax(0,1.2fr)_minmax(0,1fr)_96px] gap-2 items-center px-3 py-2 rounded-lg border border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/70 font-mono text-xs text-gray-800 dark:text-gray-200"
					>
						<span class="text-gray-400 dark:text-gray-500"
							>#{{ row.id }}</span
						>
						<div>
							<span
								class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold"
								:class="getCategoryBadgeClass(row.categoria)"
							>
								<span
									class="w-1.5 h-1.5 rounded-full shrink-0"
									:class="getCategoryDotClass(row.categoria)"
								/>
								<span>{{ row.categoria }}</span>
							</span>
						</div>
						<span class="truncate">{{ row.agente }}</span>
						<span class="text-right font-semibold">{{
							row.importoLabel
						}}</span>
					</div>
				</div>
			</div>

			<!-- Stato B: 3 Bucket (groupby-split & groupby-calc) -->
			<div
				v-else
				class="space-y-2.5"
				:class="isFlipActive ? 'overflow-visible' : ''"
			>
				<div class="flex items-center justify-between gap-2 flex-wrap">
					<span
						class="inline-flex items-center gap-1.5 text-[11px] font-bold text-gray-700 dark:text-gray-200"
					>
						<Layers :size="13" class="text-emerald-500" />
						<span>
							{{
								renderedMode === "groupby-calc"
									? "Aggregazioni calcolate dentro ciascun bucket"
									: "3 bucket creati da GROUP BY categoria"
							}}
						</span>
					</span>
					<span
						class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-semibold"
					>
						GROUP BY categoria
					</span>
				</div>

				<div
					class="grid grid-cols-1 md:grid-cols-3 gap-3 items-start"
					:class="isFlipActive ? 'overflow-visible' : ''"
				>
					<div
						v-for="(bucket, bIdx) in bucketsList"
						:key="bucket.id"
						class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs flex flex-col justify-between"
						:class="
							isFlipActive ? 'overflow-visible' : 'overflow-hidden'
						"
					>
						<!-- Intestazione Bucket -->
						<div
							class="px-3 py-2 border-b flex items-center justify-between gap-2 rounded-t-xl"
							:class="
								getCategoryBucketHeaderClass(bucket.categoria)
							"
						>
							<span
								class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
							>
								<span
									class="w-2 h-2 rounded-full shrink-0"
									:class="
										getCategoryDotClass(bucket.categoria)
									"
								/>
								<span>{{ bucket.categoria }}</span>
							</span>
							<span
								class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
							>
								{{ bucket.rowIds.length }}
								{{
									bucket.rowIds.length === 1
										? "riga"
										: "righe"
								}}
							</span>
						</div>

						<!-- Righe nel Bucket (stessi data-gbm-row-id per il volo FLIP) -->
						<div class="p-2.5 space-y-1.5">
							<div
								v-for="row in getBucketRows(bucket)"
								:key="row.id"
								:data-gbm-row-id="row.id"
								class="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-800 bg-gray-50/85 dark:bg-gray-950/75 font-mono text-[11px] text-gray-800 dark:text-gray-200"
							>
								<span class="inline-flex items-center gap-1.5 min-w-0">
									<span
										class="w-1.5 h-1.5 rounded-full shrink-0"
										:class="
											getCategoryDotClass(row.categoria)
										"
									/>
									<span
										class="text-gray-400 dark:text-gray-500 shrink-0"
										>#{{ row.id }}</span
									>
									<span class="truncate">{{
										row.agente
									}}</span>
								</span>
								<span class="font-semibold shrink-0">{{
									row.importoLabel
								}}</span>
							</div>
						</div>

						<!-- Pill aggregazioni (Passo 3: accensione sequenziale) -->
						<div
							v-if="renderedMode === 'groupby-calc'"
							class="px-2.5 pb-2.5 pt-1.5 border-t border-gray-100 dark:border-gray-800"
						>
							<Transition name="gbm-pill-fade">
								<div
									v-if="bIdx < revealedCalcCount"
									class="flex flex-wrap gap-1.5"
								>
									<span
										class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
									>
										<span>COUNT(*)</span>
										<span class="opacity-60">=</span>
										<span class="font-bold">{{
											bucket.count
										}}</span>
									</span>
									<span
										class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60"
									>
										<span>SUM</span>
										<span class="opacity-60">=</span>
										<span class="font-bold">{{
											bucket.sumLabel
										}}</span>
									</span>
								</div>
								<div
									v-else
									class="font-mono text-[10px] text-gray-400 dark:text-gray-500 py-0.5"
								>
									Calcolo in corso…
								</div>
							</Transition>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- ================================================================= -->
		<!-- CONCETTO 3: HAVING (CANCELLO FILTRO SEQUENZIALE SUI GRUPPI)       -->
		<!-- ================================================================= -->
		<div v-else-if="isHavingMode" class="space-y-3">
			<!-- Richiamo discreto al filtro WHERE avvenuto prima -->
			<div
				v-if="scene.whereReminder"
				class="rounded-lg border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/75 dark:bg-violet-950/35 px-3 py-1.5 flex items-center gap-2 text-[11px] text-violet-900 dark:text-violet-200"
			>
				<Filter
					:size="12"
					class="text-violet-600 dark:text-violet-400 shrink-0"
				/>
				<span>{{ scene.whereReminder }}</span>
			</div>

			<!-- I 3 bucket raggruppati -->
			<div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
				<div
					v-for="(bucket, bIdx) in bucketsList"
					:key="bucket.id"
					class="gbm-having-card rounded-xl border p-3 flex flex-col justify-between gap-2.5"
					:class="
						getBucketHavingState(bucket, bIdx) === 'inspecting'
							? 'border-purple-400 dark:border-purple-500 bg-purple-50/45 dark:bg-purple-950/30 ring-2 ring-purple-400/50 dark:ring-purple-500/40 scale-[1.02]'
							: getBucketHavingState(bucket, bIdx) === 'accepted'
								? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25 shadow-xs'
								: getBucketHavingState(bucket, bIdx) ===
									  'rejected'
									? 'border-dashed border-2 border-red-400 dark:border-red-700 bg-red-50/55 dark:bg-red-950/30 opacity-60'
									: 'border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs'
					"
				>
					<div class="space-y-2">
						<div
							class="flex items-center justify-between gap-2 flex-wrap"
						>
							<span
								class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
							>
								<span
									class="w-2 h-2 rounded-full shrink-0"
									:class="
										getCategoryDotClass(bucket.categoria)
									"
								/>
								<span>{{ bucket.categoria }}</span>
							</span>

							<Transition name="gbm-pill-fade" mode="out-in">
								<span
									v-if="
										getBucketHavingState(bucket, bIdx) ===
										'inspecting'
									"
									key="insp"
									class="px-2 py-0.5 rounded-full font-mono text-[9px] font-bold bg-purple-100 dark:bg-purple-900/70 text-purple-800 dark:text-purple-200"
								>
									Controllo…
								</span>
								<span
									v-else-if="
										getBucketHavingState(bucket, bIdx) ===
										'accepted'
									"
									key="acc"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-sans text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200"
								>
									<CheckCircle2 :size="10" />
									<span>Ammesso</span>
								</span>
								<span
									v-else-if="
										getBucketHavingState(bucket, bIdx) ===
										'rejected'
									"
									key="rej"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-sans text-[10px] font-semibold bg-red-100 dark:bg-red-900/70 text-red-700 dark:text-red-300"
								>
									<XCircle :size="10" />
									<span>Scartato</span>
								</span>
							</Transition>
						</div>

						<div class="space-y-1 font-mono text-[10px]">
							<div
								v-for="row in getBucketRows(bucket)"
								:key="row.id"
								class="px-2 py-1 rounded bg-gray-50/90 dark:bg-gray-950/70 border border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
							>
								<span>#{{ row.id }} · {{ row.agente }}</span>
								<span class="font-semibold">{{
									row.importoLabel
								}}</span>
							</div>
						</div>
					</div>

					<div
						class="flex items-center justify-between gap-1.5 pt-2 border-t border-gray-100 dark:border-gray-800 font-mono text-[10px]"
					>
						<span
							class="px-2 py-0.5 rounded-md border font-semibold"
							:class="
								getBucketHavingState(bucket, bIdx) ===
								'rejected'
									? 'bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800'
									: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
							"
						>
							COUNT(*) = <strong>{{ bucket.count }}</strong>
						</span>
						<span
							v-if="
								getBucketHavingState(bucket, bIdx) ===
									'accepted' ||
								getBucketHavingState(bucket, bIdx) ===
									'rejected'
							"
							class="text-[10px] font-bold"
							:class="
								bucket.passesHaving
									? 'text-emerald-700 dark:text-emerald-300'
									: 'text-red-600 dark:text-red-400'
							"
						>
							{{ bucket.havingReason }}
						</span>
						<span
							v-else
							class="text-gray-400 dark:text-gray-500"
						>
							SUM = {{ bucket.sumLabel }}
						</span>
					</div>
				</div>
			</div>

			<!-- Barra Cancello Filtro HAVING -->
			<div
				class="rounded-xl border-2 border-dashed px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap transition-colors duration-500"
				:class="
					renderedMode === 'having-gate' ||
					renderedMode === 'having-result'
						? 'border-purple-400 dark:border-purple-600 bg-purple-50/75 dark:bg-purple-950/35'
						: 'border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80'
				"
			>
				<div class="flex items-center gap-2">
					<Filter
						:size="14"
						class="text-purple-600 dark:text-purple-400 shrink-0"
					/>
					<span
						class="font-mono text-xs font-bold text-purple-900 dark:text-purple-200"
					>
						{{ scene.havingExpression || "HAVING COUNT(*) >= 2" }}
					</span>
				</div>
				<span
					class="font-mono text-[10px] font-semibold text-purple-700/85 dark:text-purple-300/85"
				>
					{{
						renderedMode === "having-ready"
							? "Pronto a valutare 3 bucket"
							: renderedMode === "having-gate"
								? `Valutati ${evaluatedBucketCount} di ${bucketsList.length} bucket`
								: `${acceptedBuckets.length} ammessi · ${bucketsList.length - acceptedBuckets.length} scartato`
					}}
				</span>
			</div>

			<!-- Risultato finale (Passo 3) -->
			<Transition name="gbm-result-in">
				<div
					v-if="renderedMode === 'having-result'"
					class="space-y-2.5"
				>
					<div class="flex justify-center">
						<ArrowDown
							:size="15"
							class="text-emerald-500"
						/>
					</div>
					<div
						class="rounded-xl border border-emerald-300/80 dark:border-emerald-800/70 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
					>
						<div
							class="px-3.5 py-2 bg-emerald-50/85 dark:bg-emerald-950/45 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2"
						>
							<span
								class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
							>
								<Sparkles :size="13" />
								<span>Risultato finale (2 gruppi ammessi)</span>
							</span>
							<span
								class="font-mono text-[10px] text-red-600/85 dark:text-red-400/85"
							>
								Servizi escluso
							</span>
						</div>
						<div class="overflow-x-auto">
							<table
								class="w-full text-left border-collapse font-mono text-xs"
							>
								<thead>
									<tr
										class="border-b border-gray-200 dark:border-gray-800 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300"
									>
										<th class="px-3 py-1.5 font-semibold">
											categoria
										</th>
										<th class="px-3 py-1.5 font-semibold">
											num_vendite
										</th>
										<th class="px-3 py-1.5 font-semibold">
											totale
										</th>
									</tr>
								</thead>
								<tbody
									class="divide-y divide-gray-100 dark:divide-gray-800/70"
								>
									<tr
										v-for="b in acceptedBuckets"
										:key="b.id"
										class="bg-emerald-50/45 dark:bg-emerald-950/20 text-gray-900 dark:text-gray-100"
									>
										<td class="px-3 py-2 font-semibold">
											{{ b.categoria }}
										</td>
										<td class="px-3 py-2">
											{{ b.count }}
										</td>
										<td class="px-3 py-2 font-semibold">
											{{ b.sumLabel }}
										</td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</Transition>
		</div>

		<!-- ================================================================= -->
		<!-- CONCETTO 4: ORDINE SQL (2 COLONNE PULITE + IMBUTO RECAP)          -->
		<!-- ================================================================= -->
		<div v-else-if="isOrderMode" class="space-y-4">
			<!-- PASSAGGIO 1: Come la scrivi vs Come la esegue PostgreSQL -->
			<div
				v-if="renderedMode === 'order-compare'"
				class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
			>
				<!-- Colonna Sinistra: Query scritta nell'ordine SQL -->
				<div
					class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden flex flex-col"
				>
					<div
						class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
					>
						<span
							class="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
						>
							Come la scrivi
						</span>
						<span
							class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
						>
							ordine del codice SQL
						</span>
					</div>

					<div class="p-3 space-y-1.5 flex-1">
						<div
							v-for="item in writtenOrderClauses"
							:key="`w-${item.execStep}`"
							@mouseenter="hoveredExecStep = item.execStep"
							@mouseleave="hoveredExecStep = null"
							class="gbm-order-row rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
							:class="
								item.isKeyJump
									? 'border-amber-300 dark:border-amber-600/80 bg-amber-50/85 dark:bg-amber-950/35 shadow-xs'
									: hoveredExecStep === item.execStep
										? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/30'
										: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60'
							"
						>
							<div class="flex items-center gap-2 min-w-0">
								<span
									class="font-mono text-[10px] font-bold text-gray-400 dark:text-gray-500 w-4 shrink-0"
								>
									{{ item.writtenOrder }}.
								</span>
								<code
									class="font-mono text-[11px] truncate"
									:class="
										item.isKeyJump
											? 'font-bold text-amber-900 dark:text-amber-200'
											: 'font-semibold text-gray-800 dark:text-gray-100'
									"
								>
									{{ item.sqlLine }}
								</code>
							</div>

							<span
								class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold"
								:class="
									item.isKeyJump
										? 'bg-amber-200/90 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 border-amber-400 dark:border-amber-600'
										: 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
								"
							>
								<span>Step {{ item.execStep }}</span>
							</span>
						</div>
					</div>
				</div>

				<!-- Colonna Destra: Sequenza verticale reale 1 -> 8 -->
				<div
					class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden flex flex-col"
				>
					<div
						class="px-3.5 py-2.5 bg-emerald-50/85 dark:bg-emerald-950/45 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2"
					>
						<span
							class="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200"
						>
							Come la esegue PostgreSQL
						</span>
						<span
							class="font-mono text-[10px] text-emerald-700/80 dark:text-emerald-300/80"
						>
							ordine reale 1 → 8
						</span>
					</div>

					<div class="p-3 space-y-1.5 flex-1">
						<div
							v-for="(item, idx) in execOrderClauses"
							:key="`e-${item.execStep}`"
							@mouseenter="hoveredExecStep = item.execStep"
							@mouseleave="hoveredExecStep = null"
							class="gbm-order-row rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
							:class="[
								idx < revealedOrderSteps
									? 'opacity-100 translate-y-0'
									: 'opacity-25 translate-y-1',
								item.isKeyJump
									? 'border-amber-300 dark:border-amber-600/80 bg-amber-50/90 dark:bg-amber-950/40 ring-1 ring-amber-400/50 dark:ring-amber-500/40'
									: hoveredExecStep === item.execStep
										? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35'
										: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/50',
							]"
						>
							<div class="flex items-center gap-2 min-w-0">
								<span
									class="inline-flex items-center justify-center w-5 h-5 rounded-full border font-mono text-[10px] font-bold shrink-0"
									:class="
										getOrderAccentBadgeClass(item.accent)
									"
								>
									{{ item.execStep }}
								</span>
								<span
									class="font-mono text-[11px] font-bold shrink-0"
									:class="
										item.isKeyJump
											? 'text-amber-900 dark:text-amber-200'
											: 'text-gray-900 dark:text-gray-100'
									"
								>
									{{ item.clause }}
								</span>
								<span
									v-if="item.isKeyJump"
									class="px-1.5 py-0.2 rounded text-[9px] font-sans font-bold bg-amber-200/90 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 shrink-0"
								>
									scritta 1ª!
								</span>
							</div>

							<span
								class="text-[11px] text-gray-600 dark:text-gray-300 text-right truncate"
							>
								{{ item.microDesc }}
							</span>
						</div>
					</div>
				</div>
			</div>

			<!-- PASSAGGIO 2: Recap a imbuto + 2 regole d'oro -->
			<div v-else class="space-y-4">
				<!-- Flusso / Imbuto dei dati su vendite -->
				<div
					class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
				>
					<div
						class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
					>
						<span
							class="text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200"
						>
							Il viaggio dei dati su vendite
						</span>
						<span
							class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
						>
							8 righe → 2 gruppi ordinati
						</span>
					</div>

					<div class="p-3.5 space-y-2">
						<div
							v-for="(st, sIdx) in scene.funnelSteps ?? []"
							:key="st.step"
							class="gbm-order-row flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
							:class="
								sIdx < revealedFunnelSteps
									? 'opacity-100 translate-y-0'
									: 'opacity-20 translate-y-1'
							"
						>
							<div
								class="sm:w-[270px] shrink-0 flex items-center gap-2 min-w-0"
							>
								<span
									class="inline-flex items-center justify-center w-5 h-5 rounded-full font-mono text-[10px] font-bold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 shrink-0"
								>
									{{ st.step }}
								</span>
								<code
									class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
								>
									{{ st.clause }}
								</code>
							</div>

							<div class="flex-1 min-w-0">
								<div
									class="gbm-funnel-bar rounded-lg border px-3 py-1.5 flex items-center justify-between gap-2 min-w-[170px]"
									:class="getFunnelBarClass(st.accent)"
									:style="{
										width:
											sIdx < revealedFunnelSteps
												? `${st.widthPercent}%`
												: '28%',
									}"
								>
									<span
										class="font-mono text-[11px] font-bold whitespace-nowrap"
									>
										{{ st.countLabel }}
									</span>
									<span
										class="text-[10px] opacity-85 truncate"
									>
										{{ st.detail }}
									</span>
								</div>
							</div>
						</div>
					</div>
				</div>

				<!-- Le 2 regole d'oro -->
				<div
					v-if="scene.goldenRules && scene.goldenRules.length > 0"
					class="grid grid-cols-1 sm:grid-cols-2 gap-3"
				>
					<div
						v-for="rule in scene.goldenRules"
						:key="rule.id"
						class="rounded-xl border p-3.5 space-y-2"
						:class="
							rule.valid
								? 'border-emerald-300/90 dark:border-emerald-700/80 bg-emerald-50/75 dark:bg-emerald-950/35'
								: 'border-rose-300/90 dark:border-rose-800/80 bg-rose-50/75 dark:bg-rose-950/35'
						"
					>
						<div class="flex items-center gap-2">
							<CheckCircle2
								v-if="rule.valid"
								:size="15"
								class="text-emerald-600 dark:text-emerald-400 shrink-0"
							/>
							<XCircle
								v-else
								:size="15"
								class="text-rose-600 dark:text-rose-400 shrink-0"
							/>
							<span
								class="text-xs font-bold"
								:class="
									rule.valid
										? 'text-emerald-900 dark:text-emerald-100'
										: 'text-rose-900 dark:text-rose-100'
								"
							>
								{{ rule.title }}
							</span>
						</div>

						<code
							class="block font-mono text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
							:class="
								rule.valid
									? 'bg-white/85 dark:bg-gray-950/60 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200'
									: 'bg-white/85 dark:bg-gray-950/60 border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-300'
							"
						>
							{{ rule.example }}
						</code>

						<p
							class="text-[11px] leading-relaxed"
							:class="
								rule.valid
									? 'text-emerald-900/90 dark:text-emerald-200/90'
									: 'text-rose-900/90 dark:text-rose-200/90'
							"
						>
							{{ rule.explanation }}
						</p>
					</div>
				</div>
			</div>
		</div>

		<!-- Nota informativa opzionale -->
		<Transition name="gbm-pill-fade" mode="out-in">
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
.gbm-scan-row {
	transition:
		background-color 360ms cubic-bezier(0.22, 1, 0.36, 1),
		color 360ms cubic-bezier(0.22, 1, 0.36, 1),
		opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
		box-shadow 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-flying-row {
	box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.25);
}

.gbm-having-card {
	transition:
		background-color 520ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 520ms cubic-bezier(0.22, 1, 0.36, 1),
		opacity 520ms cubic-bezier(0.22, 1, 0.36, 1),
		box-shadow 520ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-order-row {
	transition:
		opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
		background-color 280ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-funnel-bar {
	transition: width 540ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes gbm-pop {
	0% {
		transform: scale(0.86);
		opacity: 0.7;
	}
	55% {
		transform: scale(1.08);
		opacity: 1;
	}
	100% {
		transform: scale(1);
		opacity: 1;
	}
}

.gbm-tick-pop {
	animation: gbm-pop 380ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbm-pill-fade-enter-active,
.gbm-pill-fade-leave-active {
	transition:
		opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}
.gbm-pill-fade-enter-from {
	opacity: 0;
	transform: translateY(6px);
}
.gbm-pill-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

.gbm-result-in-enter-active,
.gbm-result-in-leave-active {
	transition:
		opacity 480ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 480ms cubic-bezier(0.22, 1, 0.36, 1);
}
.gbm-result-in-enter-from {
	opacity: 0;
	transform: translateY(12px);
}
.gbm-result-in-leave-to {
	opacity: 0;
	transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
	.gbm-scan-row,
	.gbm-having-card,
	.gbm-order-row,
	.gbm-funnel-bar,
	.gbm-pill-fade-enter-active,
	.gbm-pill-fade-leave-active,
	.gbm-result-in-enter-active,
	.gbm-result-in-leave-active {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
	.gbm-tick-pop {
		animation: none !important;
	}
}
</style>
