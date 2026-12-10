<script setup lang="ts">
import { ref, onMounted } from "vue";
import {
	Database,
	BookOpen,
	Code2,
	Sun,
	Moon,
	ArrowLeft,
	CheckCircle2,
	Loader2,
} from "lucide-vue-next";
import { useDark, useToggle } from "@vueuse/core";
import { useDbStore } from "./store/useDbStore";
import { type ConceptConfig } from "./data/concepts";
import RoadmapView from "./views/RoadmapView.vue";
import LessonView from "./views/LessonView.vue";
import HomeView from "./views/HomeView.vue";

const dbStore = useDbStore();
const activeView = ref<"roadmap" | "lesson" | "playground">("roadmap");

const isDark = useDark();
const toggleDark = useToggle(isDark);

const handleSelectConcept = async (concept: ConceptConfig) => {
	activeView.value = "lesson";
	await dbStore.loadConcept(concept);
};

onMounted(async () => {
	await dbStore.bootDatabase();
});
</script>

<template>
	<div
		class="h-screen w-screen overflow-hidden flex bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors duration-300"
	>
		<!-- SIDEBAR DI NAVIGAZIONE -->
		<aside
			class="w-14 shrink-0 border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-between py-3 transition-colors duration-300"
		>
			<div class="flex flex-col items-center gap-2">
				<!-- Pulsante Roadmap -->
				<button
					@click="activeView = 'roadmap'"
					title="Roadmap dei Concetti"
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
					@click="activeView = 'lesson'"
					title="Lezione Visiva"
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
					@click="activeView = 'playground'"
					title="Laboratorio SQL"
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
						isDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'
					"
					class="p-2.5 rounded-lg text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-800 transition-colors cursor-pointer"
				>
					<Sun v-if="isDark" :size="18" />
					<Moon v-else :size="18" />
				</button>
			</div>
		</aside>

		<!-- AREA PRINCIPALE -->
		<div class="flex-1 flex flex-col overflow-hidden">
			<!-- Header Top Bar -->
			<header
				class="h-12 px-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-3 shrink-0 transition-colors duration-300"
			>
				<div class="flex items-center gap-3 min-w-0">
					<span
						class="text-sm font-bold tracking-tight text-gray-900 dark:text-white shrink-0"
					>
						Postgres Visualizer
					</span>

					<span class="text-gray-300 dark:text-gray-700">/</span>

					<template v-if="activeView !== 'roadmap'">
						<button
							@click="activeView = 'roadmap'"
							class="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-emerald-600 dark:text-gray-400 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
						>
							<ArrowLeft :size="13" />
							<span>Roadmap</span>
						</button>
						<span class="text-gray-300 dark:text-gray-700">·</span>
						<span
							class="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-medium truncate"
						>
							{{ dbStore.activeConcept.title }}
						</span>
					</template>
					<span
						v-else
						class="text-xs font-mono text-gray-500 dark:text-gray-400"
					>
						Schema: public
					</span>
				</div>

				<!-- Switcher rapido Lezione / Laboratorio + Badge Stato PGlite -->
				<div class="flex items-center gap-3 shrink-0">
					<div
						v-if="activeView !== 'roadmap'"
						class="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
					>
						<button
							@click="activeView = 'lesson'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activeView === 'lesson'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<BookOpen :size="12" />
							<span>Lezione</span>
						</button>

						<button
							@click="activeView = 'playground'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activeView === 'playground'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<Code2 :size="12" />
							<span>Laboratorio</span>
						</button>
					</div>

					<span
						v-if="dbStore.isReady"
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60"
					>
						<CheckCircle2 :size="12" />
						<span>PGlite WASM Ready</span>
					</span>
					<span
						v-else
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60"
					>
						<Loader2 :size="12" class="animate-spin" />
						<span>Avvio PostgreSQL...</span>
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