<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ArrowLeft, ArrowRight, RotateCcw, Terminal } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { WhiteboardFrame } from "../../../curriculum/types";
import { useReducedMotion } from "../../../composables/useReducedMotion";
import { useScrollReveal } from "../../../composables/useScrollReveal";
import type { NavDirection } from "./composables/tableFlowResolver";
import EmptyDbScene from "./scenes/EmptyDbScene.vue";
import SchemaSkeletonScene from "./scenes/SchemaSkeletonScene.vue";
import TableFlowScene from "./scenes/TableFlowScene.vue";
import ConstraintGateScene from "./scenes/ConstraintGateScene.vue";
import RelationGraphScene from "./scenes/RelationGraphScene.vue";
import JoinMatchScene from "./scenes/JoinMatchScene.vue";
import ExecutionPipelineScene from "./scenes/ExecutionPipelineScene.vue";
import GroupByMotionScene from "./scenes/groupby/GroupByMotionScene.vue";

const props = defineProps<{
	frames: WhiteboardFrame[];
	frameIndex: number;
}>();

const emit = defineEmits<{
	(e: "update:frameIndex", index: number): void;
}>();

const { t } = useI18n();

const whiteboardRootRef = ref<HTMLElement | null>(null);
const navDirection = ref<NavDirection>("forward");
const conceptGeneration = ref(0);
const isMotionFlipActive = ref(false);
const svgRecomputeTick = ref(0);

const { prefersReducedMotion } = useReducedMotion();
const { revealState } = useScrollReveal(
	whiteboardRootRef,
	prefersReducedMotion,
);

const safeFrameIndex = computed(() => {
	if (props.frames.length === 0) return 0;
	return Math.min(Math.max(0, props.frameIndex), props.frames.length - 1);
});

const currentFrame = computed<WhiteboardFrame | undefined>(
	() => props.frames[safeFrameIndex.value] ?? props.frames[0],
);

const isFirst = computed(() => safeFrameIndex.value <= 0);
const isLast = computed(() => safeFrameIndex.value >= props.frames.length - 1);

const goPrev = () => {
	if (!isFirst.value) emit("update:frameIndex", safeFrameIndex.value - 1);
};

const goNext = () => {
	if (!isLast.value) emit("update:frameIndex", safeFrameIndex.value + 1);
};

const replay = () => {
	emit("update:frameIndex", 0);
};

const triggerSvgRecompute = () => {
	svgRecomputeTick.value += 1;
};

const sceneRenderKey = computed(() => {
	const frame = currentFrame.value;
	if (!frame) return `empty:${conceptGeneration.value}`;
	if (frame.scene.kind === "table-flow") {
		return `table-flow:${conceptGeneration.value}:${frame.scene.tableName}`;
	}
	if (frame.scene.kind === "groupby-motion") {
		return `groupby-motion:${conceptGeneration.value}`;
	}
	if (frame.scene.kind === "execution-pipeline") {
		return `execution-pipeline:${conceptGeneration.value}`;
	}
	return `scene:${conceptGeneration.value}:${frame.scene.kind}:${safeFrameIndex.value}`;
});

const sceneTransitionName = computed(() => {
	if (prefersReducedMotion.value) return "wb-none";
	return navDirection.value === "back" ? "wb-slide-back" : "wb-slide-forward";
});

let lastFramesRef: WhiteboardFrame[] | null = null;
let lastFrameIdx = -1;

watch(
	() => [props.frames, safeFrameIndex.value] as const,
	([newFrames, newIdx]) => {
		const isConceptSwitch =
			lastFramesRef !== null && lastFramesRef !== newFrames;
		const isInitial = lastFramesRef === null;

		if (
			isConceptSwitch ||
			newFrames[newIdx]?.scene.kind !== "groupby-motion"
		) {
			isMotionFlipActive.value = false;
		}

		if (isInitial) {
			navDirection.value = "forward";
		} else if (isConceptSwitch) {
			conceptGeneration.value += 1;
			navDirection.value = "forward";
		} else if (newIdx !== lastFrameIdx) {
			navDirection.value = newIdx < lastFrameIdx ? "back" : "forward";
		}

		lastFramesRef = newFrames;
		lastFrameIdx = newIdx;
		triggerSvgRecompute();
	},
	{ immediate: true },
);
</script>

<template>
	<div
		v-if="currentFrame"
		ref="whiteboardRootRef"
		class="cw-whiteboard-root shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950 transition-colors duration-300"
		:class="[
			isMotionFlipActive ? 'overflow-visible' : 'overflow-hidden',
			revealState === 'pending'
				? 'cw-reveal-pending'
				: revealState === 'revealed'
					? 'cw-reveal-enter'
					: '',
		]"
	>
		<!-- Header Lavagna -->
		<div
			class="px-4 py-2.5 rounded-t-xl border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 flex items-center justify-between gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 transition-colors duration-300"
			>
				{{ currentFrame.badge }}
			</span>
			<span
				class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
			>
				{{
					t("whiteboard.stepProgress", {
						current: safeFrameIndex + 1,
						total: frames.length,
					})
				}}
			</span>
		</div>

		<!-- Area Lavagna Puntinata -->
		<div
			class="p-5 space-y-4 min-h-[220px] flex flex-col justify-between bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
		>
			<div class="space-y-4">
				<!-- Comando SQL reale dello step (resta stabile se identico tra step) -->
				<Transition
					:name="prefersReducedMotion ? 'wb-none' : 'wb-cmd-fade'"
					mode="out-in"
				>
					<div
						v-if="currentFrame.commandSql"
						:key="currentFrame.commandSql"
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
				</Transition>

				<Transition
					:name="sceneTransitionName"
					mode="out-in"
					@after-enter="triggerSvgRecompute"
				>
					<div :key="sceneRenderKey" class="space-y-4">
						<EmptyDbScene
							v-if="currentFrame.scene.kind === 'empty-db'"
							:scene="currentFrame.scene"
						/>
						<SchemaSkeletonScene
							v-else-if="
								currentFrame.scene.kind === 'schema-skeleton'
							"
							:scene="currentFrame.scene"
						/>
						<TableFlowScene
							v-else-if="currentFrame.scene.kind === 'table-flow'"
							:frames="frames"
							:frame-index="safeFrameIndex"
							:direction="navDirection"
							:reduced-motion="prefersReducedMotion"
							:concept-generation="conceptGeneration"
						/>
						<ConstraintGateScene
							v-else-if="
								currentFrame.scene.kind === 'constraint-gate'
							"
							:scene="currentFrame.scene"
						/>
						<RelationGraphScene
							v-else-if="
								currentFrame.scene.kind === 'relation-graph'
							"
							:scene="currentFrame.scene"
							:reduced-motion="prefersReducedMotion"
							:recompute-tick="svgRecomputeTick"
						/>
						<JoinMatchScene
							v-else-if="currentFrame.scene.kind === 'join-match'"
							:scene="currentFrame.scene"
							:reduced-motion="prefersReducedMotion"
							:recompute-tick="svgRecomputeTick"
						/>
						<GroupByMotionScene
							v-else-if="
								currentFrame.scene.kind === 'groupby-motion'
							"
							:scene="currentFrame.scene"
							:direction="navDirection"
							:reduced-motion="prefersReducedMotion"
							@flip-active="isMotionFlipActive = $event"
						/>
						<ExecutionPipelineScene
							v-else-if="
								currentFrame.scene.kind === 'execution-pipeline'
							"
							:scene="currentFrame.scene"
							:frame-index="safeFrameIndex"
							:direction="navDirection"
							:reduced-motion="prefersReducedMotion"
						/>
					</div>
				</Transition>
			</div>

			<!-- Didascalia pulita -->
			<p
				class="text-xs text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200/80 dark:border-gray-800/80"
			>
				{{ currentFrame.caption }}
			</p>
		</div>

		<!-- Controlli Lavagna: Indietro / Pallini / Avanti -->
		<div
			class="px-4 py-2.5 rounded-b-xl border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2"
		>
			<button
				@click="goPrev"
				:disabled="isFirst"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
			>
				<ArrowLeft :size="13" />
				<span>{{ t("common.back") }}</span>
			</button>

			<!-- Pallini cliccabili -->
			<div class="flex items-center gap-1.5">
				<button
					v-for="(_, idx) in frames"
					:key="idx"
					@click="emit('update:frameIndex', idx)"
					:title="t('whiteboard.goToStep', { step: idx + 1 })"
					:aria-label="t('whiteboard.goToStep', { step: idx + 1 })"
					class="h-2 rounded-full transition-all cursor-pointer"
					:class="
						idx === safeFrameIndex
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
				<span>{{ t("common.next") }}</span>
				<ArrowRight :size="13" />
			</button>

			<button
				v-else
				@click="replay"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
			>
				<RotateCcw :size="13" />
				<span>{{ t("common.replay") }}</span>
			</button>
		</div>
	</div>
</template>

<style scoped>
/* === VARIABILI GLOBALI KEYNOTE MAGIC MOVE === */
.cw-whiteboard-root {
	--mm-ease: cubic-bezier(0.22, 1, 0.36, 1);
	--mm-speed-scale: 1;
	--mm-dir-scale: 1;
}

/* === INGRESSO DISCRETO ALLO SCROLL (INTERSECTION OBSERVER) === */
.cw-reveal-pending {
	opacity: 0;
	transform: translateY(12px);
}

.cw-reveal-enter {
	opacity: 1;
	transform: translateY(0);
	transition:
		opacity calc(680ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(680ms * var(--mm-speed-scale)) var(--mm-ease);
}

/* === TRANSIZIONI DIREZIONALI ALTRE SCENE (~600ms forward, ~360ms back) === */
.wb-slide-forward-leave-active {
	transition:
		opacity calc(240ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(240ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-forward-enter-active {
	transition:
		opacity calc(360ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(360ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-forward-enter-from {
	opacity: 0;
	transform: translateX(18px);
}
.wb-slide-forward-leave-to {
	opacity: 0;
	transform: translateX(-14px);
}

.wb-slide-back-leave-active {
	transition:
		opacity calc(144ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(144ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-back-enter-active {
	transition:
		opacity calc(216ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(216ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-back-enter-from {
	opacity: 0;
	transform: translateX(-18px);
}
.wb-slide-back-leave-to {
	opacity: 0;
	transform: translateX(14px);
}

.wb-cmd-fade-enter-active,
.wb-cmd-fade-leave-active {
	transition:
		opacity calc(220ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(220ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-cmd-fade-enter-from {
	opacity: 0;
	transform: translateY(3px);
}
.wb-cmd-fade-leave-to {
	opacity: 0;
	transform: translateY(-3px);
}

@media (prefers-reduced-motion: reduce) {
	.cw-whiteboard-root {
		--mm-speed-scale: 0;
	}
	.cw-reveal-pending,
	.cw-reveal-enter {
		opacity: 1 !important;
		transform: none !important;
		transition: none !important;
	}
	.wb-slide-forward-enter-active,
	.wb-slide-forward-leave-active,
	.wb-slide-back-enter-active,
	.wb-slide-back-leave-active,
	.wb-cmd-fade-enter-active,
	.wb-cmd-fade-leave-active {
		transition-duration: 0.01ms !important;
		transition-delay: 0ms !important;
		animation: none !important;
	}
}
</style>
