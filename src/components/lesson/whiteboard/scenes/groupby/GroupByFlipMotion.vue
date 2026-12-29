<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { Layers, Table } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	GroupByMotionBucket,
	GroupByMotionMode,
	GroupByMotionSceneData,
} from "../../../../../curriculum/types";
import { useStepTimers } from "../../../../../composables/useStepTimers";
import {
	buildRowsById,
	getBucketRows,
	getCategoryBadgeClass,
	getCategoryBucketHeaderClass,
	getCategoryDotClass,
} from "./groupbyMotionShared";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const emit = defineEmits<{
	(e: "flip-active", active: boolean): void;
}>();

const { t } = useI18n();

const { scheduleTimer, scheduleRaf, clearAll } = useStepTimers();

const stageRef = ref<HTMLElement | null>(null);
const renderedMode = ref<GroupByMotionMode>(props.scene.mode);
const isFlipActive = ref(false);
const revealedCalcCount = ref(0);

const rowsById = computed(() => buildRowsById(props.scene.rows));
const bucketsList = computed<GroupByMotionBucket[]>(
	() => props.scene.buckets ?? [],
);

const isBucketLayoutMode = (mode: GroupByMotionMode) =>
	mode === "groupby-split" || mode === "groupby-calc";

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

const clearMotion = (resetFlipStyles = true) => {
	clearAll();
	if (resetFlipStyles) {
		clearInlineFlipStyles();
		setFlipState(false);
	}
};

const startCalcReveal = (mode: GroupByMotionMode) => {
	revealedCalcCount.value = 0;
	if (mode !== "groupby-calc") return;

	const buckets = bucketsList.value;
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
};

const runGroupByFlip = async (nextMode: GroupByMotionMode) => {
	const stage = stageRef.value;
	if (!stage || props.reducedMotion) {
		clearMotion(true);
		renderedMode.value = nextMode;
		startCalcReveal(nextMode);
		return;
	}

	// 1. FIRST: misura le posizioni reali correnti (anche a mezz'aria su clic rapidi)
	const firstRects = new Map<string, DOMRect>();
	stage.querySelectorAll<HTMLElement>("[data-gbm-row-id]").forEach((el) => {
		const id = el.dataset.gbmRowId;
		if (id) firstRects.set(id, el.getBoundingClientRect());
	});

	clearMotion(false);
	setFlipState(true);

	// 2. LAST: aggiorna layout target e attendi il commit DOM
	renderedMode.value = nextMode;
	await nextTick();

	// Pulisci SEMPRE eventuali transition/transform inline residui PRIMA di leggere Last
	clearInlineFlipStyles();

	const newEls = Array.from(
		stage.querySelectorAll<HTMLElement>("[data-gbm-row-id]"),
	);
	if (newEls.length === 0 || firstRects.size === 0) {
		setFlipState(false);
		startCalcReveal(nextMode);
		return;
	}

	const isReverse = nextMode === "groupby-source" || props.direction === "back";
	const durationMs = isReverse ? 1008 : 1550; // 1550ms avanti, ~0.65x indietro
	const staggerMs = isReverse ? 98 : 150;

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
		startCalcReveal(nextMode);
		return;
	}

	// Reflow forzato + doppio requestAnimationFrame per agganciare sempre la transizione GPU
	void stage.offsetHeight;

	const maxOrder = animatedItems.reduce(
		(max, item) => Math.max(max, item.order),
		0,
	);
	const totalFlightMs = durationMs + maxOrder * staggerMs + 80;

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
					startCalcReveal("groupby-calc");
				}
			}, totalFlightMs);
		});
	});
};

watch(
	() => props.scene.mode,
	(nextMode, prevMode) => {
		if (!prevMode) {
			renderedMode.value = nextMode;
			startCalcReveal(nextMode);
			return;
		}

		const shouldFlip =
			(prevMode === "groupby-source" && isBucketLayoutMode(nextMode)) ||
			(isBucketLayoutMode(prevMode) && nextMode === "groupby-source");

		if (shouldFlip) {
			void runGroupByFlip(nextMode);
			return;
		}

		clearMotion(true);
		renderedMode.value = nextMode;
		startCalcReveal(nextMode);
	},
	{ immediate: true },
);

watch(
	() => props.reducedMotion,
	(reduced) => {
		if (reduced) {
			clearMotion(true);
			renderedMode.value = props.scene.mode;
			startCalcReveal(props.scene.mode);
		}
	},
);

onBeforeUnmount(() => {
	clearMotion(true);
});
</script>

<template>
	<div
		ref="stageRef"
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
					{{
						t("whiteboard.motion.rowsInOneTable", {
							count: scene.rows.length,
						})
					}}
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
								? t("whiteboard.motion.bucketsAggCalculated")
								: t("whiteboard.motion.bucketsCreatedByGroup")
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
						:class="getCategoryBucketHeaderClass(bucket.categoria)"
					>
						<span
							class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
						>
							<span
								class="w-2 h-2 rounded-full shrink-0"
								:class="getCategoryDotClass(bucket.categoria)"
							/>
							<span>{{ bucket.categoria }}</span>
						</span>
						<span
							class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
						>
							{{ bucket.rowIds.length }}
							{{
								bucket.rowIds.length === 1
									? t("common.row")
									: t("common.rows")
							}}
						</span>
					</div>

					<!-- Righe nel Bucket (stessi data-gbm-row-id per il volo FLIP) -->
					<div class="p-2.5 space-y-1.5">
						<div
							v-for="row in getBucketRows(bucket, rowsById)"
							:key="row.id"
							:data-gbm-row-id="row.id"
							class="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-800 bg-gray-50/85 dark:bg-gray-950/75 font-mono text-[11px] text-gray-800 dark:text-gray-200"
						>
							<span
								class="inline-flex items-center gap-1.5 min-w-0"
							>
								<span
									class="w-1.5 h-1.5 rounded-full shrink-0"
									:class="getCategoryDotClass(row.categoria)"
								/>
								<span
									class="text-gray-400 dark:text-gray-500 shrink-0"
									>#{{ row.id }}</span
								>
								<span class="truncate">{{ row.agente }}</span>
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
								{{ t("common.computing") }}
							</div>
						</Transition>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<style scoped>
.gbm-flying-row {
	box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.25);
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

@media (prefers-reduced-motion: reduce) {
	.gbm-pill-fade-enter-active,
	.gbm-pill-fade-leave-active {
		transition-duration: 0.01ms !important;
		animation: none !important;
	}
}
</style>
