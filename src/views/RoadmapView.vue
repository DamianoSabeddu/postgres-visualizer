<script setup lang="ts">
import { computed } from "vue";
import {
	BookOpen,
	CheckCircle2,
	Lock,
	Sparkles,
	Database,
	Layers,
	GitBranch,
	Cpu,
	Search,
} from "lucide-vue-next";
import { ROADMAP_CONCEPTS, type ConceptConfig } from "../data/concepts";
import { useDbStore } from "../store/useDbStore";

const dbStore = useDbStore();

const emit = defineEmits<{
	(e: "select-concept", concept: ConceptConfig): void;
}>();

const areas: ConceptConfig["area"][] = [
	"Fondamenti",
	"Struttura (DDL) & Dati (DML)",
	"Relazioni",
	"Aggregazioni & Transazioni",
	"Indici & JSONB",
];

const conceptsByArea = computed(() =>
	areas.map((area) => ({
		name: area,
		items: ROADMAP_CONCEPTS.filter((c) => c.area === area),
	})),
);

const stepLabelById = computed<Record<string, string>>(() => {
	const counters: Record<number, number> = {};
	const labels: Record<string, string> = {};
	for (const concept of ROADMAP_CONCEPTS) {
		const nextIndex = (counters[concept.phase] ?? 0) + 1;
		counters[concept.phase] = nextIndex;
		labels[concept.id] = `${concept.phase}.${nextIndex}`;
	}
	return labels;
});

const getCompletedCount = (concept: ConceptConfig): number =>
	concept.challenges.filter((challenge) =>
		dbStore.isChallengeCompleted(challenge.id),
	).length;

const isAllChallengesCompleted = (concept: ConceptConfig): boolean =>
	concept.challenges.length > 0 &&
	getCompletedCount(concept) === concept.challenges.length;

const getAreaIcon = (area: ConceptConfig["area"]) => {
	switch (area) {
		case "Fondamenti":
			return Database;
		case "Struttura (DDL) & Dati (DML)":
			return Layers;
		case "Relazioni":
			return GitBranch;
		case "Aggregazioni & Transazioni":
			return Cpu;
		case "Indici & JSONB":
			return Search;
	}
};
</script>

<template>
	<div
		class="h-full w-full overflow-y-auto bg-gray-50 dark:bg-gray-950 p-8 transition-colors duration-300"
	>
		<div class="max-w-5xl mx-auto space-y-10">
			<!-- Hero Header -->
			<div
				class="space-y-3 border-b border-gray-200 dark:border-gray-800 pb-6"
			>
				<div
					class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400"
				>
					<Sparkles :size="14" />
					<span>Percorso Interattivo PostgreSQL nel Browser</span>
				</div>
				<h1
					class="text-2xl font-bold text-gray-900 dark:text-white tracking-tight"
				>
					Roadmap dei Concetti
				</h1>
				<p class="text-sm text-gray-600 dark:text-gray-400 max-w-2xl">
					Seleziona una tappa per caricare un database PostgreSQL
					dedicato direttamente nel browser, eseguire query reali e
					osservare passo-passo come il motore elabora righe, colonne
					e piani di esecuzione.
				</p>
			</div>

			<!-- Aree Tematiche -->
			<div
				v-for="group in conceptsByArea"
				:key="group.name"
				class="space-y-4"
			>
				<div
					class="flex items-center gap-2.5 text-gray-800 dark:text-gray-200"
				>
					<component
						:is="getAreaIcon(group.name)"
						:size="18"
						class="text-emerald-500"
					/>
					<h2 class="text-sm font-bold uppercase tracking-wider">
						{{ group.name }}
					</h2>
				</div>

				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div
						v-for="concept in group.items"
						:key="concept.id"
						@click="
							concept.available && emit('select-concept', concept)
						"
						class="group relative rounded-xl border p-5 transition-all duration-200 flex flex-col justify-between gap-4"
						:class="
							concept.available
								? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-emerald-500 dark:hover:border-emerald-500 shadow-sm hover:shadow-md cursor-pointer'
								: 'bg-gray-100/60 dark:bg-gray-900/40 border-gray-200/60 dark:border-gray-800/60 opacity-60 cursor-not-allowed'
						"
					>
						<div class="space-y-2">
							<div class="flex items-center justify-between">
								<span
									class="text-[11px] font-mono font-semibold text-gray-400 dark:text-gray-500"
								>
									TAPPA {{ stepLabelById[concept.id] }}
								</span>
								<span
									v-if="concept.available"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400"
								>
									<BookOpen :size="11" />
									Inizia Lezione
								</span>
								<span
									v-else
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-200 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
								>
									<Lock :size="10" /> In arrivo
								</span>
							</div>

							<h3
								class="text-base font-bold text-gray-900 dark:text-gray-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors"
							>
								{{ concept.title }}
							</h3>
							<p
								class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed"
							>
								{{ concept.subtitle }}
							</p>
						</div>

						<div
							v-if="concept.available"
							class="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] font-mono text-gray-400 dark:text-gray-500"
						>
							<span>Tabella: {{ concept.defaultTable }}</span>
							<span
								class="inline-flex items-center gap-1"
								:class="
									isAllChallengesCompleted(concept)
										? 'text-emerald-600 dark:text-emerald-400 font-semibold'
										: 'text-gray-400 dark:text-gray-500'
								"
							>
								<CheckCircle2
									v-if="isAllChallengesCompleted(concept)"
									:size="12"
								/>
								{{ getCompletedCount(concept) }}/{{
									concept.challenges.length
								}}
								sfide completate
							</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>
