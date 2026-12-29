<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import {
	BookOpen,
	ArrowLeft,
	ArrowRight,
	ArrowDown,
	Code2,
	Lightbulb,
	CheckCircle2,
	MousePointerClick,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { useLocale } from "../composables/useLocale";
import { useDbStore } from "../store/useDbStore";
import {
	getLessonByConceptId,
	type LessonContent,
	type LessonConcept,
	type AnatomyToken,
} from "../curriculum";
import ConceptWhiteboard from "../components/lesson/whiteboard/ConceptWhiteboard.vue";

const emit = defineEmits<{
	(e: "start-lab"): void;
}>();

const { t } = useI18n();
const { locale } = useLocale();
const dbStore = useDbStore();

const activeConceptIdx = ref(0);
const activeFrameIdx = ref(0);
const selectedTokenId = ref<string | null>(null);
const summaryRef = ref<HTMLElement | null>(null);

const lesson = computed<LessonContent | null>(() => {
	return getLessonByConceptId(dbStore.activeConcept.id, locale.value) ?? null;
});

const safeConceptIdx = computed(() => {
	const total = lesson.value?.concepts.length ?? 0;
	if (total === 0) return 0;
	return Math.min(Math.max(0, activeConceptIdx.value), total - 1);
});

const currentConcept = computed<LessonConcept | null>(() => {
	if (!lesson.value) return null;
	return lesson.value.concepts[safeConceptIdx.value] ?? null;
});

const safeFrameIdx = computed(() => {
	const total = currentConcept.value?.frames.length ?? 0;
	if (total === 0) return 0;
	return Math.min(Math.max(0, activeFrameIdx.value), total - 1);
});

const allTokensInConcept = computed<AnatomyToken[]>(() => {
	if (!currentConcept.value) return [];
	return currentConcept.value.anatomyLines.flatMap((line) => line.tokens);
});

const selectedToken = computed<AnatomyToken | null>(() => {
	if (allTokensInConcept.value.length === 0) return null;
	if (selectedTokenId.value) {
		const found = allTokensInConcept.value.find(
			(t) => t.id === selectedTokenId.value,
		);
		if (found) return found;
	}
	return allTokensInConcept.value[0] ?? null;
});

watch(
	() => dbStore.activeConcept.id,
	() => {
		activeConceptIdx.value = 0;
		activeFrameIdx.value = 0;
		selectedTokenId.value = null;
	},
);

watch(activeConceptIdx, () => {
	activeFrameIdx.value = 0;
	selectedTokenId.value = null;
});

const selectConcept = (idx: number) => {
	if (!lesson.value) return;
	const clamped = Math.min(
		Math.max(0, idx),
		Math.max(0, lesson.value.concepts.length - 1),
	);
	activeConceptIdx.value = clamped;
	activeFrameIdx.value = 0;
	selectedTokenId.value = null;
};

const goNextConcept = () => {
	if (!lesson.value) return;
	if (safeConceptIdx.value < lesson.value.concepts.length - 1) {
		activeConceptIdx.value = safeConceptIdx.value + 1;
		activeFrameIdx.value = 0;
		selectedTokenId.value = null;
	} else {
		summaryRef.value?.scrollIntoView({ behavior: "smooth" });
	}
};

const goPrevConcept = () => {
	if (safeConceptIdx.value > 0) {
		activeConceptIdx.value = safeConceptIdx.value - 1;
		activeFrameIdx.value = 0;
		selectedTokenId.value = null;
	}
};

const handleKeydown = (e: KeyboardEvent) => {
	if (e.altKey || e.ctrlKey || e.metaKey) return;
	const target = e.target as HTMLElement | null;
	if (
		target &&
		(target.tagName === "INPUT" ||
			target.tagName === "TEXTAREA" ||
			target.isContentEditable)
	) {
		return;
	}
	if (!currentConcept.value) return;

	if (
		e.key === "ArrowRight" &&
		safeFrameIdx.value < currentConcept.value.frames.length - 1
	) {
		activeFrameIdx.value = safeFrameIdx.value + 1;
	} else if (e.key === "ArrowLeft" && safeFrameIdx.value > 0) {
		activeFrameIdx.value = safeFrameIdx.value - 1;
	}
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));

const getTokenClasses = (token: AnatomyToken, isSelected: boolean) => {
	const ring = isSelected
		? "ring-2 ring-offset-1 ring-offset-gray-900"
		: "opacity-85 hover:opacity-100";
	switch (token.color) {
		case "emerald":
			return `${ring} bg-emerald-500/20 text-emerald-300 border-emerald-500/40 ring-emerald-400`;
		case "sky":
			return `${ring} bg-sky-500/20 text-sky-300 border-sky-500/40 ring-sky-400`;
		case "amber":
			return `${ring} bg-amber-500/20 text-amber-300 border-amber-500/40 ring-amber-400`;
		case "purple":
			return `${ring} bg-purple-500/20 text-purple-300 border-purple-500/40 ring-purple-400`;
		case "rose":
			return `${ring} bg-rose-500/20 text-rose-300 border-rose-500/40 ring-rose-400`;
		default:
			return `${ring} bg-slate-500/20 text-slate-200 border-slate-500/40 ring-slate-400`;
	}
};
</script>

<template>
	<div
		class="h-full w-full overflow-y-auto bg-gray-50 dark:bg-gray-950 transition-colors duration-300"
	>
		<div
			v-if="lesson && currentConcept"
			class="w-full max-w-5xl 2xl:max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8"
		>
			<!-- INTESTAZIONE LEZIONE -->
			<header class="space-y-3">
				<div class="flex items-center justify-between gap-3 flex-wrap">
					<span
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
					>
						<BookOpen :size="12" />
						<span>{{ lesson.phaseLabel }}</span>
					</span>

					<button
						@click="emit('start-lab')"
						class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
					>
						<span>{{ t("lesson.skipToLab") }}</span>
						<ArrowRight :size="13" />
					</button>
				</div>

				<h1
					class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white"
				>
					{{ lesson.title }}
				</h1>
				<p
					class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed"
				>
					{{ lesson.subtitle }}
				</p>
			</header>

			<!-- SEZIONE 1: STEPPER CONCETTI CHIAVE -->
			<section class="space-y-5">
				<div class="flex flex-wrap items-center gap-2">
					<button
						v-for="(concept, idx) in lesson.concepts"
						:key="concept.id"
						@click="selectConcept(idx)"
						class="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold border transition-all cursor-pointer"
						:class="
							idx === safeConceptIdx
								? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
								: 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-emerald-400 dark:hover:border-emerald-700'
						"
					>
						<span
							class="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center"
							:class="
								idx === safeConceptIdx
									? 'bg-white/20 text-white'
									: 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
							"
						>
							{{ idx + 1 }}
						</span>
						<span>{{ concept.label }}</span>
					</button>
				</div>

				<!-- CARD DEL CONCETTO ATTIVO -->
				<div
					class="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm p-4 sm:p-6 space-y-6 transition-colors duration-300"
				>
					<!-- Spiegazione breve -->
					<div class="space-y-2">
						<h2
							class="text-lg font-bold text-gray-900 dark:text-white"
						>
							{{ currentConcept.title }}
						</h2>
						<p
							class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed"
						>
							{{ currentConcept.explanation }}
						</p>
					</div>

					<!-- A. ANATOMIA DEL COMANDO (CLICCABILE) -->
					<div class="space-y-3">
						<div
							class="flex items-center justify-between gap-2 flex-wrap"
						>
							<span
								class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
							>
								<Code2 :size="14" class="text-emerald-500" />
								<span>{{ currentConcept.anatomyTitle }}</span>
							</span>
							<span
								class="inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500"
							>
								<MousePointerClick :size="12" />
								<span>{{ t("lesson.anatomyHint") }}</span>
							</span>
						</div>

						<!-- Box Codice -->
						<div
							class="rounded-xl bg-gray-900 dark:bg-black/80 border border-gray-800 p-4 font-mono text-xs space-y-2 overflow-x-auto"
						>
							<div
								v-for="(
									line, lineIdx
								) in currentConcept.anatomyLines"
								:key="lineIdx"
								class="flex items-center flex-wrap gap-1.5 leading-relaxed min-w-0"
								:style="{
									paddingLeft: `${(line.indent || 0) * 1.25}rem`,
								}"
							>
								<button
									v-for="token in line.tokens"
									:key="token.id"
									@click="selectedTokenId = token.id"
									class="max-w-full px-2 py-0.5 rounded-md border text-left whitespace-normal break-words transition-all cursor-pointer"
									:class="
										getTokenClasses(
											token,
											selectedToken?.id === token.id,
										)
									"
								>
									{{ token.code }}
								</button>
								<span
									v-if="line.suffix"
									class="text-gray-400"
									>{{ line.suffix }}</span
								>
							</div>
						</div>

						<!-- Spiegazione del token selezionato -->
						<div
							v-if="selectedToken"
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950/70 px-4 py-3 flex flex-col gap-2 min-w-0"
						>
							<code
								class="self-start max-w-full whitespace-pre-wrap break-words px-2.5 py-1 rounded-md bg-gray-900 dark:bg-black/80 border border-gray-800 text-emerald-300 font-mono text-xs font-semibold leading-relaxed"
							>
								{{ selectedToken.code }}
							</code>
							<div class="min-w-0 space-y-0.5 text-xs">
								<p
									class="font-semibold text-gray-800 dark:text-gray-100"
								>
									{{ selectedToken.role }}
								</p>
								<p
									class="text-gray-600 dark:text-gray-400 leading-relaxed"
								>
									{{ selectedToken.description }}
								</p>
							</div>
						</div>
					</div>

					<!-- B. LAVAGNA VISIVA PASSO-PASSO -->
					<div class="space-y-2.5">
						<div class="flex items-center justify-between gap-2 flex-wrap">
							<span
								class="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
							>
								{{ t("lesson.whiteboardTitle") }}
							</span>
							<span
								class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
							>
								{{ t("lesson.keyboardHint") }}
							</span>
						</div>

						<ConceptWhiteboard
							:key="`${lesson.conceptId}:${currentConcept.id}`"
							:frames="currentConcept.frames"
							:frame-index="safeFrameIdx"
							@update:frame-index="activeFrameIdx = $event"
						/>
					</div>

					<!-- Navigazione tra concetti -->
					<div
						class="pt-4 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3"
					>
						<button
							@click="goPrevConcept"
							:disabled="safeConceptIdx === 0"
							class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
						>
							<ArrowLeft :size="14" />
							<span>{{ t("lesson.prevConcept") }}</span>
						</button>

						<button
							@click="goNextConcept"
							class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 hover:opacity-90 transition-opacity cursor-pointer"
						>
							<template
								v-if="
									safeConceptIdx <
									lesson.concepts.length - 1
								"
							>
								<span>{{
									t("lesson.nextConcept", {
										label:
											lesson.concepts[safeConceptIdx + 1]
												?.label ?? "",
									})
								}}</span>
								<ArrowRight :size="14" />
							</template>
							<template v-else>
								<span>{{ t("lesson.goToSummary") }}</span>
								<ArrowDown :size="14" />
							</template>
						</button>
					</div>
				</div>
			</section>

			<!-- SEZIONE 2: RIASSUNTO & REGOLA D'ORO -->
			<section ref="summaryRef" class="space-y-4">
				<h2
					class="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2"
				>
					<CheckCircle2 :size="17" class="text-emerald-500" />
					<span>{{ t("lesson.summaryTitle") }}</span>
				</h2>

				<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<div
						v-for="item in lesson.summaryItems"
						:key="item.command"
						class="min-w-0 p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-1.5"
					>
						<code
							class="block font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 break-words"
						>
							{{ item.command }}
						</code>
						<p
							class="text-xs text-gray-600 dark:text-gray-400 leading-relaxed"
						>
							{{ item.effect }}
						</p>
					</div>
				</div>

				<!-- Regola d'oro -->
				<div
					class="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex items-start gap-3"
				>
					<Lightbulb
						:size="18"
						class="text-amber-500 shrink-0 mt-0.5"
					/>
					<div class="space-y-0.5">
						<p
							class="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400"
						>
							{{ t("lesson.goldenRuleTitle") }}
						</p>
						<p
							class="text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
						>
							{{ lesson.goldenRule }}
						</p>
					</div>
				</div>
			</section>

			<!-- CTA FINALE VERSO IL LABORATORIO PGLITE -->
			<section
				class="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/40 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
			>
				<div class="space-y-1">
					<h3
						class="text-base font-bold text-gray-900 dark:text-white"
					>
						{{ t("lesson.ctaTitle") }}
					</h3>
					<p class="text-xs text-gray-600 dark:text-gray-300">
						{{ t("lesson.ctaBodyPrefix") }}
						<strong>{{
							dbStore.activeConcept.defaultTable
						}}</strong>
						{{
							t("lesson.ctaBodySuffix", {
								count: dbStore.activeConcept.challenges.length,
							})
						}}
					</p>
				</div>

				<button
					@click="emit('start-lab')"
					class="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer"
				>
					<span>{{ t("lesson.openLab") }}</span>
					<ArrowRight :size="15" />
				</button>
			</section>
		</div>

		<!-- Fallback se un concetto futuro non ha ancora la lezione -->
		<div
			v-else
			class="h-full flex flex-col items-center justify-center p-8 text-center gap-4"
		>
			<p class="text-sm text-gray-500 dark:text-gray-400">
				{{ t("lesson.fallbackText") }}
			</p>
			<button
				@click="emit('start-lab')"
				class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
			>
				<span>{{ t("lesson.goToLab") }}</span>
				<ArrowRight :size="14" />
			</button>
		</div>
	</div>
</template>
