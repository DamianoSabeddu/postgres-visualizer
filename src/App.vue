<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import {
	Database,
	BookOpen,
	Code2,
	Sun,
	Moon,
	ArrowLeft,
	CheckCircle2,
	Loader2,
	Menu,
	X,
} from "lucide-vue-next";
import { useDark, useToggle } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import { useLocale } from "./composables/useLocale";
import { useDbStore } from "./store/useDbStore";
import { type ConceptConfig } from "./curriculum/types";
import RoadmapView from "./views/RoadmapView.vue";
import LessonView from "./views/LessonView.vue";
import HomeView from "./views/HomeView.vue";

type AppView = "roadmap" | "lesson" | "playground";

const { t } = useI18n();
const { locale, setLocale } = useLocale();
const dbStore = useDbStore();
const activeView = ref<AppView>("roadmap");
const isMobileMenuOpen = ref(false);

const isDark = useDark();
const toggleDark = useToggle(isDark);

const navigateTo = (view: AppView) => {
	activeView.value = view;
	isMobileMenuOpen.value = false;
};

const handleSelectConcept = async (concept: ConceptConfig) => {
	navigateTo("lesson");
	await dbStore.loadConcept(concept);
};

const handleKeydown = (event: KeyboardEvent) => {
	if (event.key === "Escape" && isMobileMenuOpen.value) {
		isMobileMenuOpen.value = false;
	}
};

onMounted(async () => {
	window.addEventListener("keydown", handleKeydown);
	await dbStore.bootDatabase();
});

onUnmounted(() => {
	window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
	<div
		class="h-screen w-screen overflow-hidden flex bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors duration-300"
	>
		<!-- SIDEBAR DI NAVIGAZIONE (Desktop >= md) -->
		<aside
			class="hidden md:flex w-14 shrink-0 border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 flex-col items-center justify-between py-3 transition-colors duration-300"
		>
			<div class="flex flex-col items-center gap-2">
				<!-- Pulsante Roadmap -->
				<button
					@click="navigateTo('roadmap')"
					:title="t('nav.roadmapTitle')"
					:aria-label="t('nav.roadmapTitle')"
					class="p-2.5 rounded-lg transition-colors cursor-pointer"
					:class="
						activeView === 'roadmap'
							? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
							: 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-800'
					"
				>
					<Database :size="20" />
				</button>

				<!-- Pulsante Lezione Teorica -->
				<button
					@click="navigateTo('lesson')"
					:title="t('nav.lessonTitle')"
					:aria-label="t('nav.lessonTitle')"
					class="p-2.5 rounded-lg transition-colors cursor-pointer"
					:class="
						activeView === 'lesson'
							? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
							: 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-800'
					"
				>
					<BookOpen :size="20" />
				</button>

				<!-- Pulsante Playground SQL -->
				<button
					@click="navigateTo('playground')"
					:title="t('nav.labTitle')"
					:aria-label="t('nav.labTitle')"
					class="p-2.5 rounded-lg transition-colors cursor-pointer"
					:class="
						activeView === 'playground'
							? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
							: 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-800'
					"
				>
					<Code2 :size="20" />
				</button>
			</div>

			<!-- Toggle Tema Scuro / Chiaro -->
			<div class="flex flex-col items-center gap-2">
				<button
					@click="toggleDark()"
					:title="
						isDark
							? t('nav.switchToLight')
							: t('nav.switchToDark')
					"
					:aria-label="
						isDark
							? t('nav.switchToLight')
							: t('nav.switchToDark')
					"
					class="p-2.5 rounded-lg text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-800 transition-colors cursor-pointer"
				>
					<Sun v-if="isDark" :size="18" />
					<Moon v-else :size="18" />
				</button>
			</div>
		</aside>

		<!-- BACKDROP DRAWER MOBILE (< md) -->
		<Transition
			enter-active-class="transition-opacity duration-200 ease-out"
			enter-from-class="opacity-0"
			enter-to-class="opacity-100"
			leave-active-class="transition-opacity duration-150 ease-in"
			leave-from-class="opacity-100"
			leave-to-class="opacity-0"
		>
			<div
				v-if="isMobileMenuOpen"
				@click="isMobileMenuOpen = false"
				class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] md:hidden"
				aria-hidden="true"
			/>
		</Transition>

		<!-- DRAWER MOBILE SCORREVOLE (< md) -->
		<Transition
			enter-active-class="transition-transform duration-200 ease-out"
			enter-from-class="-translate-x-full"
			enter-to-class="translate-x-0"
			leave-active-class="transition-transform duration-150 ease-in"
			leave-from-class="translate-x-0"
			leave-to-class="-translate-x-full"
		>
			<aside
				v-if="isMobileMenuOpen"
				role="dialog"
				aria-modal="true"
				:aria-label="t('nav.menuLabel')"
				class="fixed inset-y-0 left-0 z-50 w-64 max-w-[80vw] border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col justify-between shadow-xl md:hidden"
			>
				<div class="p-4 space-y-4">
					<div
						class="flex items-center justify-between gap-2 pb-3 border-b border-gray-200 dark:border-gray-800"
					>
						<span
							class="text-sm font-bold tracking-tight text-gray-900 dark:text-white truncate"
						>
							{{ t("nav.appName") }}
						</span>
						<button
							@click="isMobileMenuOpen = false"
							:aria-label="t('nav.closeMenu')"
							class="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
						>
							<X :size="18" />
						</button>
					</div>

					<nav class="flex flex-col gap-1.5">
						<button
							@click="navigateTo('roadmap')"
							class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
							:class="
								activeView === 'roadmap'
									? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 font-semibold'
									: 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
							"
						>
							<Database :size="18" class="shrink-0" />
							<span>{{ t("nav.roadmap") }}</span>
						</button>

						<button
							@click="navigateTo('lesson')"
							class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
							:class="
								activeView === 'lesson'
									? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 font-semibold'
									: 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
							"
						>
							<BookOpen :size="18" class="shrink-0" />
							<span>{{ t("nav.lesson") }}</span>
						</button>

						<button
							@click="navigateTo('playground')"
							class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
							:class="
								activeView === 'playground'
									? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 font-semibold'
									: 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
							"
						>
							<Code2 :size="18" class="shrink-0" />
							<span>{{ t("nav.lab") }}</span>
						</button>
					</nav>
				</div>

				<div
					class="p-4 border-t border-gray-200 dark:border-gray-800 space-y-2"
				>
					<div class="flex items-center justify-between px-3 py-1.5">
						<span class="text-xs font-medium text-gray-500 dark:text-gray-400">
							{{ t("nav.languageShort") }}
						</span>
						<div
							role="group"
							:aria-label="t('nav.languageLabel')"
							class="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
						>
							<button
								@click="setLocale('it')"
								:aria-pressed="locale === 'it'"
								:title="t('nav.switchToItalian')"
								class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
								:class="
									locale === 'it'
										? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
										: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
								"
							>
								IT
							</button>
							<button
								@click="setLocale('en')"
								:aria-pressed="locale === 'en'"
								:title="t('nav.switchToEnglish')"
								class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
								:class="
									locale === 'en'
										? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
										: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
								"
							>
								EN
							</button>
						</div>
					</div>

					<button
						@click="toggleDark()"
						class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
					>
						<Sun v-if="isDark" :size="18" class="shrink-0" />
						<Moon v-else :size="18" class="shrink-0" />
						<span>{{
							isDark ? t("nav.lightTheme") : t("nav.darkTheme")
						}}</span>
					</button>
				</div>
			</aside>
		</Transition>

		<!-- AREA PRINCIPALE -->
		<div class="flex-1 min-w-0 flex flex-col overflow-hidden">
			<!-- Header Top Bar -->
			<header
				class="h-12 px-3 sm:px-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2 sm:gap-3 shrink-0 transition-colors duration-300"
			>
				<div class="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
					<button
						@click="isMobileMenuOpen = true"
						:aria-label="t('nav.openMenu')"
						:aria-expanded="isMobileMenuOpen"
						class="md:hidden p-1.5 -ml-1 rounded-lg text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
					>
						<Menu :size="18" />
					</button>

					<span
						class="text-sm font-bold tracking-tight text-gray-900 dark:text-white truncate"
					>
						{{ t("nav.appName") }}
					</span>

					<span
						class="hidden lg:inline text-gray-300 dark:text-gray-700 shrink-0"
						>/</span
					>

					<template v-if="activeView !== 'roadmap'">
						<button
							@click="navigateTo('roadmap')"
							class="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-emerald-600 dark:text-gray-400 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
						>
							<ArrowLeft :size="13" />
							<span>{{ t("nav.roadmap") }}</span>
						</button>
						<span
							class="hidden lg:inline text-gray-300 dark:text-gray-700 shrink-0"
							>·</span
						>
						<span
							class="hidden lg:inline text-xs font-mono text-emerald-600 dark:text-emerald-400 font-medium truncate"
						>
							{{ dbStore.activeConcept.title }}
						</span>
					</template>
					<span
						v-else
						class="hidden lg:inline text-xs font-mono text-gray-500 dark:text-gray-400 shrink-0"
					>
						{{ t("common.schemaWithName", { name: "public" }) }}
					</span>
				</div>

				<!-- Switcher rapido Lezione / Laboratorio + Toggle Lingua + Badge Stato PGlite -->
				<div class="flex items-center gap-2 sm:gap-3 shrink-0">
					<div
						v-if="activeView !== 'roadmap'"
						class="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
					>
						<button
							@click="navigateTo('lesson')"
							class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
							:class="
								activeView === 'lesson'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<BookOpen :size="12" />
							<span>{{ t("nav.lesson") }}</span>
						</button>

						<button
							@click="navigateTo('playground')"
							class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
							:class="
								activeView === 'playground'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<Code2 :size="12" />
							<span>{{ t("nav.lab") }}</span>
						</button>
					</div>

					<!-- Toggle compatto IT / EN -->
					<div
						role="group"
						:aria-label="t('nav.languageLabel')"
						class="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
					>
						<button
							@click="setLocale('it')"
							:aria-pressed="locale === 'it'"
							:title="t('nav.switchToItalian')"
							class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
							:class="
								locale === 'it'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							IT
						</button>
						<button
							@click="setLocale('en')"
							:aria-pressed="locale === 'en'"
							:title="t('nav.switchToEnglish')"
							class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
							:class="
								locale === 'en'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							EN
						</button>
					</div>

					<span
						v-if="dbStore.isReady"
						:title="t('nav.pgliteReady')"
						:aria-label="t('nav.pgliteReady')"
						class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 whitespace-nowrap"
					>
						<CheckCircle2 :size="12" class="shrink-0" />
						<span class="hidden sm:inline md:hidden">{{ t("nav.pgliteShort") }}</span>
						<span class="hidden md:inline">{{ t("nav.pgliteReady") }}</span>
					</span>
					<span
						v-else
						:title="t('nav.bootingPostgres')"
						:aria-label="t('nav.bootingPostgres')"
						class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 whitespace-nowrap"
					>
						<Loader2 :size="12" class="animate-spin shrink-0" />
						<span class="hidden sm:inline">{{ t("nav.bootingPostgres") }}</span>
					</span>
				</div>
			</header>

			<!-- Contenuto Dinamico -->
			<main class="flex-1 overflow-hidden">
				<RoadmapView
					v-if="activeView === 'roadmap'"
					@select-concept="handleSelectConcept"
				/>
				<LessonView
					v-else-if="activeView === 'lesson'"
					@start-lab="activeView = 'playground'"
				/>
				<HomeView v-else />
			</main>
		</div>
	</div>
</template>