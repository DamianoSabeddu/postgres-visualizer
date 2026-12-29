<script setup lang="ts">
import { ref, watch } from "vue";
import type { GroupByMotionSceneData } from "../../../../../curriculum/types";
import {
	isAggMode,
	isGroupByMode,
	isHavingMode,
	isOrderMode,
} from "./groupbyMotionShared";
import AggregationsMotion from "./AggregationsMotion.vue";
import GroupByFlipMotion from "./GroupByFlipMotion.vue";
import HavingGateMotion from "./HavingGateMotion.vue";
import OrderRecapMotion from "./OrderRecapMotion.vue";

const props = defineProps<{
	scene: GroupByMotionSceneData;
	direction: "forward" | "back";
	reducedMotion: boolean;
}>();

const emit = defineEmits<{
	(e: "flip-active", active: boolean): void;
}>();

const isFlipActive = ref(false);

const handleFlipActive = (active: boolean) => {
	isFlipActive.value = active;
	emit("flip-active", active);
};

watch(
	() => props.scene.mode,
	(mode) => {
		if (!isGroupByMode(mode) && isFlipActive.value) {
			handleFlipActive(false);
		}
	},
);
</script>

<template>
	<div
		class="gbm-root space-y-3"
		:class="isFlipActive ? 'overflow-visible' : ''"
	>
		<AggregationsMotion
			v-if="isAggMode(scene.mode)"
			:scene="scene"
			:direction="direction"
			:reduced-motion="reducedMotion"
		/>
		<GroupByFlipMotion
			v-else-if="isGroupByMode(scene.mode)"
			:scene="scene"
			:direction="direction"
			:reduced-motion="reducedMotion"
			@flip-active="handleFlipActive"
		/>
		<HavingGateMotion
			v-else-if="isHavingMode(scene.mode)"
			:scene="scene"
			:direction="direction"
			:reduced-motion="reducedMotion"
		/>
		<OrderRecapMotion
			v-else-if="isOrderMode(scene.mode)"
			:scene="scene"
			:direction="direction"
			:reduced-motion="reducedMotion"
		/>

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
