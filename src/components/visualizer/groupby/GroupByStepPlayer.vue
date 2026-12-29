<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
	Database,
	Filter,
	Layers,
	Calculator,
	CheckCircle2,
	XCircle,
	Sparkles,
	ArrowUp,
} from "lucide-vue-next";
import type { GroupByAnalysis } from "../../../services/ast";
import { useStepTimers } from "../../../composables/useStepTimers";
import { formatCellValue, getAggregatePillClass } from "./pipelineModel";
import type { BucketItem, LabeledRow, PlayerPhaseId } from "./types";

const MAX_FLIP_ROWS = 30;

const props = defineProps<{
	activePhase: PlayerPhaseId;
	isPlaying: boolean;
	direction: "forward" | "back";
	analysis: GroupByAnalysis;
	allRows: LabeledRow[];
	passedRows: LabeledRow[];
	excludedRows: LabeledRow[];
	buckets: BucketItem[];
	previewColumns: string[];
	miniColumns: string[];
	queryResultCount: number;
	executionId: number;
	reducedMotion: boolean;
	selectedBucketSig: string | null;
}>();

const emit = defineEmits<{
	(e: "phase-done", phase: PlayerPhaseId): void;
	(e: "select-bucket", sig: string): void;
}>();

const { scheduleTimer, scheduleRaf, clearAll } = useStepTimers();

const stageRef = ref<HTMLElement | null>(null);
const renderedPhase = ref<PlayerPhaseId>(props.activePhase);
const isFlipActive = ref(false);
const whereScannedCount = ref(0);
const revealedAggCount = ref(0);
const evaluatedHavingCount = ref(0);

// Token monotonico per invalidare subito qualsiasi FLIP async su clic rapidi o nuova esecuzione
let runToken = 0;

const isFlatPhase = (phase: PlayerPhaseId) =>
	phase === "from" || phase === "where";

const isBucketPhase = (phase: PlayerPhaseId) =>
	phase === "groupby" ||
	phase === "aggregates" ||
	phase === "having" ||
	phase === "result";

const visibleFlatColumns = computed(() => props.previewColumns.slice(0, 5));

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
	if (!props.isPlaying) return;
	scheduleTimer(() => {
		if (token !== runToken || !props.isPlaying) return;
		emit("phase-done", phase);
	}, delayMs);
};

const runPhaseChoreography = (phase: PlayerPhaseId, token: number) => {
	if (token !== runToken) return;

	if (phase === "from") {
		whereScannedCount.value = 0;
		revealedAggCount.value = 0;
		evaluatedHavingCount.value = 0;
		schedulePhaseCompletion(
			"from",
			props.reducedMotion ? 650 : 1250,
			token,
		);
		return;
	}

	if (phase === "where") {
		revealedAggCount.value = 0;
		evaluatedHavingCount.value = 0;
		const total = props.allRows.length;
		if (props.reducedMotion || total === 0) {
			whereScannedCount.value = total;
			schedulePhaseCompletion("where", 700, token);
			return;
		}
		whereScannedCount.value = 0;
		const stepMs = Math.min(170, Math.max(75, Math.floor(1100 / total)));
		props.allRows.forEach((_, idx) => {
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
		whereScannedCount.value = props.allRows.length;
		revealedAggCount.value = 0;
		evaluatedHavingCount.value = 0;
		schedulePhaseCompletion(
			"groupby",
			props.reducedMotion ? 650 : 950,
			token,
		);
		return;
	}

	if (phase === "aggregates") {
		whereScannedCount.value = props.allRows.length;
		evaluatedHavingCount.value = 0;
		const totalBuckets = props.buckets.length;
		if (props.reducedMotion || totalBuckets === 0) {
			revealedAggCount.value = totalBuckets;
			schedulePhaseCompletion("aggregates", 700, token);
			return;
		}
		revealedAggCount.value = 0;
		const stepMs = Math.min(440, Math.max(220, Math.floor(1400 / totalBuckets)));
		props.buckets.forEach((_, idx) => {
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
		whereScannedCount.value = props.allRows.length;
		revealedAggCount.value = props.buckets.length;
		const totalBuckets = props.buckets.length;
		if (props.reducedMotion || totalBuckets === 0) {
			evaluatedHavingCount.value = totalBuckets;
			schedulePhaseCompletion("having", 750, token);
			return;
		}
		evaluatedHavingCount.value = 0;
		const stepMs = Math.min(480, Math.max(240, Math.floor(1500 / totalBuckets)));
		props.buckets.forEach((_, idx) => {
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
	whereScannedCount.value = props.allRows.length;
	revealedAggCount.value = props.buckets.length;
	evaluatedHavingCount.value = props.buckets.length;
	schedulePhaseCompletion("result", 450, token);
};

const runFlipTransition = async (
	nextPhase: PlayerPhaseId,
	token: number,
) => {
	const stage = stageRef.value;
	if (
		!stage ||
		props.reducedMotion ||
		props.passedRows.length === 0 ||
		props.passedRows.length > MAX_FLIP_ROWS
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

	// 2. LAST: commuta layout e attendi il commit DOM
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

	const isReverse = isFlatPhase(nextPhase) || props.direction === "back";
	const durationMs = isReverse ? 860 : 1220;
	const staggerMs = Math.min(
		isReverse ? 70 : 110,
		Math.max(35, Math.floor(650 / Math.max(1, newEls.length))),
	);

	const rowOrder = new Map<string, number>();
	props.passedRows.forEach((r, idx) => rowOrder.set(r.rowKey, idx));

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
	() => [props.activePhase, props.executionId] as const,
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

watch(
	() => props.isPlaying,
	(playing) => {
		if (!playing) {
			// Ferma solo i timer di auto-avanzamento; se un FLIP era a metà lo assesta pulito
			clearAll();
			if (isFlipActive.value) {
				clearInlineFlipStyles();
				isFlipActive.value = false;
			}
			// Mostra lo stato completo della fase corrente quando si mette in pausa
			if (renderedPhase.value === "where") {
				whereScannedCount.value = props.allRows.length;
			} else if (renderedPhase.value === "aggregates") {
				revealedAggCount.value = props.buckets.length;
			} else if (renderedPhase.value === "having") {
				revealedAggCount.value = props.buckets.length;
				evaluatedHavingCount.value = props.buckets.length;
			}
			return;
		}

		// Ripresa Play dalla fase corrente
		abortMotion(true);
		const token = runToken;
		renderedPhase.value = props.activePhase;
		runPhaseChoreography(props.activePhase, token);
	},
);

watch(
	() => props.reducedMotion,
	(reduced) => {
		if (reduced) {
			abortMotion(true);
			renderedPhase.value = props.activePhase;
			whereScannedCount.value = props.allRows.length;
			revealedAggCount.value = props.buckets.length;
			evaluatedHavingCount.value = props.buckets.length;
		}
	},
);

onBeforeUnmount(() => {
	abortMotion(true);
});

const phaseMeta = computed(() => {
	switch (renderedPhase.value) {
		case "from":
			return {
				icon: Database,
				badge: props.analysis.hasJoin ? "Step 1–2 · FROM + JOIN" : "Step 1 · FROM",
				title: props.analysis.hasJoin
					? `Caricamento e unione tabelle (${props.analysis.joinSummary})`
					: `Lettura righe dalla tabella ${props.analysis.fromTable}`,
				subtitle: `${props.allRows.length} ${props.allRows.length === 1 ? "riga reale caricata" : "righe reali caricate"} da PGlite.`,
			};
		case "where":
			return {
				icon: Filter,
				badge: "Step 3 · WHERE",
				title: `Scansione righe singole: ${props.analysis.whereSummary || "filtro attivo"}`,
				subtitle: `${props.passedRows.length} passano ai bucket · ${props.excludedRows.length} scartate subito.`,
			};
		case "groupby":
			return {
				icon: Layers,
				badge: "Step 4 · GROUP BY",
				title:
					props.analysis.groupByColumns.length > 0
						? `Smistamento nei bucket reali per ${props.analysis.groupByColumns.join(", ")}`
						: "Raggruppamento globale (tutta la tabella in 1 bucket)",
				subtitle: `${props.buckets.length} ${props.buckets.length === 1 ? "bucket creato" : "bucket creati"} dai valori reali trovati.`,
			};
		case "aggregates":
			return {
				icon: Calculator,
				badge: "Step 5 · Aggregazioni",
				title: "Calcolo funzioni aggregate dentro ogni bucket",
				subtitle: props.analysis.aggregates
					.map((a) => `${a.fn}(${a.distinct ? "DISTINCT " : ""}${a.arg})`)
					.join(" · "),
			};
		case "having":
			return {
				icon: Filter,
				badge: "Step 6 · HAVING",
				title: `Cancello sui bucket: ${props.analysis.havingSummary || "filtro gruppi"}`,
				subtitle: "HAVING valuta i risultati aggregati di ogni gruppo dopo Step 5.",
			};
		case "result":
			return {
				icon: Sparkles,
				badge: "Step 7–9 · SELECT / ORDER BY / LIMIT",
				title: "Proiezione finale pronta nella tabella Risultato Query",
				subtitle: `${props.queryResultCount} ${props.queryResultCount === 1 ? "riga restituita" : "righe restituite"} da PostgreSQL.`,
			};
	}
});

const showAggregatesInBuckets = computed(
	() =>
		renderedPhase.value === "aggregates" ||
		renderedPhase.value === "having" ||
		renderedPhase.value === "result",
);

const showHavingInBuckets = computed(
	() =>
		props.analysis.hasHaving &&
		(renderedPhase.value === "having" || renderedPhase.value === "result"),
);
</script>

<template>
	<div
		ref="stageRef"
		class="shrink-0 rounded-xl border-2 border-emerald-400/80 dark:border-emerald-600/80 bg-white dark:bg-gray-900 shadow-xs transition-all"
		:class="isFlipActive ? 'overflow-visible' : 'overflow-hidden'"
	>
		<!-- Intestazione fase attiva del player -->
		<div
			class="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-emerald-50/70 dark:bg-emerald-950/35 flex items-center justify-between gap-2 flex-wrap rounded-t-xl"
		>
			<div class="flex items-center gap-2 min-w-0 flex-wrap">
				<span
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-emerald-600 text-white shrink-0"
				>
					<component :is="phaseMeta.icon" :size="11" />
					<span>{{ phaseMeta.badge }}</span>
				</span>
				<span class="text-xs font-bold text-gray-800 dark:text-gray-100">
					{{ phaseMeta.title }}
				</span>
			</div>
			<span class="font-mono text-[10px] text-gray-600 dark:text-gray-300">
				{{ phaseMeta.subtitle }}
			</span>
		</div>

		<!-- Corpo del player -->
		<div
			class="p-3.5 space-y-3"
			:class="isFlipActive ? 'overflow-visible' : ''"
		>
			<!-- A. LAYOUT PIATTO: FROM / JOIN / WHERE -->
			<div
				v-if="isFlatPhase(renderedPhase)"
				class="space-y-1.5"
				:class="isFlipActive ? 'overflow-visible' : ''"
			>
				<div
					v-if="allRows.length === 0"
					class="py-5 text-center text-xs text-gray-500 dark:text-gray-400"
				>
					La tabella sorgente non contiene righe.
				</div>

				<template v-else>
					<!-- Intestazione compatta colonne -->
					<div
						class="grid gap-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-800"
						:style="{
							gridTemplateColumns: `38px repeat(${visibleFlatColumns.length}, minmax(0, 1fr)) 86px`,
						}"
					>
						<span>#</span>
						<span
							v-for="col in visibleFlatColumns"
							:key="col"
							class="truncate"
						>
							{{ col }}
						</span>
						<span class="text-right">Stato</span>
					</div>

					<!-- Righe reali (con data-gb-row-id sulle righe che sopravvivono per il FLIP) -->
					<div
						v-for="(item, idx) in allRows"
						:key="item.rowKey"
						:data-gb-row-id="item.excluded ? undefined : item.rowKey"
						class="relative grid gap-2 items-center px-2.5 py-1.5 rounded-lg border font-mono text-[11px] transition-all duration-300"
						:style="{
							gridTemplateColumns: `38px repeat(${visibleFlatColumns.length}, minmax(0, 1fr)) 86px`,
						}"
						:class="[
							renderedPhase === 'where' && idx < whereScannedCount
								? item.excluded
									? 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/35 text-red-700/80 dark:text-red-300/80 line-through opacity-50 scale-[0.985]'
									: 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/25 text-gray-800 dark:text-gray-100'
								: renderedPhase === 'where' && idx === whereScannedCount
									? 'border-amber-400 dark:border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 text-gray-900 dark:text-gray-100 ring-1 ring-amber-400/40'
									: 'border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/70 text-gray-800 dark:text-gray-200',
						]"
					>
						<span class="text-gray-400 dark:text-gray-500">
							#{{ idx + 1 }}
						</span>
						<span
							v-for="col in visibleFlatColumns"
							:key="col"
							class="truncate"
						>
							<span
								v-if="
									item.row[col] === null ||
									item.row[col] === undefined
								"
								class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
							>
								NULL
							</span>
							<span v-else>{{ formatCellValue(item.row[col]) }}</span>
						</span>
						<div class="flex justify-end no-underline">
							<span
								v-if="renderedPhase === 'from'"
								class="px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
							>
								Letta
							</span>
							<span
								v-else-if="idx >= whereScannedCount"
								class="px-1.5 py-0.5 rounded font-sans text-[10px] text-gray-400 dark:text-gray-500"
							>
								In coda…
							</span>
							<span
								v-else-if="item.excluded"
								class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
							>
								<XCircle :size="10" />
								Scartata
							</span>
							<span
								v-else
								class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-sans text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
							>
								<CheckCircle2 :size="10" />
								Passa
							</span>
						</div>
					</div>
				</template>
			</div>

			<!-- B. LAYOUT BUCKET: GROUP BY / AGGREGAZIONI / HAVING / RESULT -->
			<div
				v-else
				class="space-y-3"
				:class="isFlipActive ? 'overflow-visible' : ''"
			>
				<!-- Banner aggancio verso la tabella Risultato in cima nella fase finale -->
				<div
					v-if="renderedPhase === 'result'"
					class="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 flex items-center justify-between gap-2 flex-wrap text-xs text-emerald-900 dark:text-emerald-100"
				>
					<span class="inline-flex items-center gap-1.5 font-semibold">
						<ArrowUp :size="13" class="text-emerald-600 dark:text-emerald-400 shrink-0" />
						<span>
							I gruppi ammessi sono stati proiettati nella tabella
							<strong class="font-mono">Risultato Query (SELECT)</strong> qui sopra.
						</span>
					</span>
					<span class="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
						{{ queryResultCount }}
						{{ queryResultCount === 1 ? "riga finale" : "righe finali" }}
					</span>
				</div>

				<p
					v-if="buckets.length === 0"
					class="py-5 text-center text-xs text-gray-500 dark:text-gray-400"
				>
					Nessuna riga ha superato <code class="font-mono">WHERE</code>: nessun bucket creato.
				</p>

				<div
					v-else
					class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start"
					:class="isFlipActive ? 'overflow-visible' : ''"
				>
					<div
						v-for="(bucket, bIdx) in buckets"
						:key="bucket.signature"
						@click="emit('select-bucket', bucket.signature)"
						class="rounded-xl border p-3 flex flex-col gap-2 transition-all duration-300 cursor-pointer"
						:class="[
							isFlipActive ? 'overflow-visible' : 'overflow-hidden',
							showHavingInBuckets &&
							bIdx < evaluatedHavingCount &&
							bucket.havingStatus === 'rejected'
								? 'border-dashed border-2 border-red-300 dark:border-red-700 bg-red-50/45 dark:bg-red-950/25 opacity-60'
								: showHavingInBuckets &&
									  bIdx < evaluatedHavingCount &&
									  bucket.havingStatus === 'accepted'
									? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/25 ring-1 ring-emerald-400/30'
									: selectedBucketSig === bucket.signature
										? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/35 dark:bg-emerald-950/20'
										: 'border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/60',
						]"
					>
						<!-- Intestazione Bucket -->
						<div class="flex items-start justify-between gap-2 flex-wrap">
							<div class="min-w-0">
								<div
									class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 break-words"
								>
									{{ bucket.title }}
								</div>
								<div class="font-mono text-[10px] text-gray-500 dark:text-gray-400">
									{{ bucket.rows.length }}
									{{ bucket.rows.length === 1 ? "riga" : "righe" }}
								</div>
							</div>

							<template v-if="showHavingInBuckets">
								<span
									v-if="bIdx >= evaluatedHavingCount"
									class="px-2 py-0.5 rounded-full font-mono text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500"
								>
									Verifica HAVING…
								</span>
								<span
									v-else-if="bucket.havingStatus === 'accepted'"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0"
								>
									<CheckCircle2 :size="11" />
									Ammesso
								</span>
								<span
									v-else-if="bucket.havingStatus === 'rejected'"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 shrink-0"
								>
									<XCircle :size="11" />
									Scartato
								</span>
							</template>
						</div>

						<!-- Righe nel Bucket (stessi data-gb-row-id per il volo FLIP) -->
						<div class="space-y-1">
							<div
								v-if="bucket.rows.length === 0"
								class="px-2.5 py-2 rounded-lg border border-dashed border-gray-200 dark:border-gray-800 font-mono text-[10px] text-gray-400 dark:text-gray-500 text-center"
							>
								0 righe in ingresso
							</div>

							<div
								v-for="item in bucket.rows"
								:key="item.rowKey"
								:data-gb-row-id="item.rowKey"
								class="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 font-mono text-[10px] text-gray-800 dark:text-gray-200"
							>
								<span class="text-gray-400 dark:text-gray-500 shrink-0">
									#{{ item.index + 1 }}
								</span>
								<div class="flex items-center gap-2 min-w-0 flex-wrap justify-end">
									<span
										v-for="col in miniColumns"
										:key="col"
										class="truncate"
									>
										<span class="text-gray-400 dark:text-gray-500 mr-0.5"
											>{{ col }}:</span
										>
										<span
											v-if="
												item.row[col] === null ||
												item.row[col] === undefined
											"
											class="px-1 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
										>
											NULL
										</span>
										<span v-else class="font-semibold">{{
											formatCellValue(item.row[col])
										}}</span>
									</span>
								</div>
							</div>
						</div>

						<!-- Pill aggregazioni reali (Step 5: accensione sequenziale) -->
						<div
							v-if="showAggregatesInBuckets && bucket.aggregates.length > 0"
							class="pt-1.5 border-t border-gray-200/70 dark:border-gray-800/70"
						>
							<Transition name="gbl-pill-fade" mode="out-in">
								<div
									v-if="bIdx < revealedAggCount"
									key="pills"
									class="flex flex-wrap gap-1.5"
								>
									<span
										v-for="(pill, pIdx) in bucket.aggregates"
										:key="pIdx"
										class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold"
										:class="getAggregatePillClass(pill.fn)"
									>
										<span class="opacity-80">{{ pill.label }}</span>
										<span class="opacity-60">=</span>
										<span class="font-bold">{{ pill.valueText }}</span>
									</span>
								</div>
								<div
									v-else
									key="pending"
									class="font-mono text-[10px] text-gray-400 dark:text-gray-500"
								>
									Calcolo aggregazioni…
								</div>
							</Transition>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<style scoped>
.gbl-flying-row {
	box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.25);
}

.gbl-pill-fade-enter-active,
.gbl-pill-fade-leave-active {
	transition:
		opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),
		transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.gbl-pill-fade-enter-from {
	opacity: 0;
	transform: translateY(6px);
}

.gbl-pill-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
	.gbl-pill-fade-enter-active,
	.gbl-pill-fade-leave-active {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
}
</style>
