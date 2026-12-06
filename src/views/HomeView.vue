<script setup lang="ts">
import { ref } from "vue";
import {
	Play,
	RotateCcw,
	AlertCircle,
	Lightbulb,
	ChevronDown,
	ChevronUp,
	BookOpen,
} from "lucide-vue-next";
import { useDbStore } from "../store/useDbStore";
import SqlEditor from "../components/editor/SqlEditor.vue";
import TableVisualizer from "../components/visualizer/TableVisualizer.vue";

const dbStore = useDbStore();
const isGuideOpen = ref(true);
const visibleHints = ref<Record<string, boolean>>({});

const handleExecute = async () => {
	await dbStore.runQuery(dbStore.activeQuery);
};

const handleReset = async () => {
	await dbStore.resetCurrentDataset();
};

const toggleHint = (challengeId: string) => {
	visibleHints.value[challengeId] = !visibleHints.value[challengeId];
};
</script>

<template>
	<div class="flex h-full w-full overflow-hidden">
		<!-- PANNELLO SINISTRO: EDITOR SQL + SCHEDA SFIDE -->
		<div
			class="w-1/2 flex flex-col border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 transition-colors duration-300"
		>
			<!-- Barra Azioni Editor -->
			<div
				class="h-10 px-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0"
			>
				<span
					class="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
				>
					Editor SQL
				</span>

				<div class="flex items-center gap-2">
					<button
						@click="handleReset"
						:disabled="!dbStore.isReady"
						title="Ripristina lo schema e i dati iniziali"
						class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 cursor-pointer"
					>
						<RotateCcw :size="13" />
						<span>Ripristina Dataset</span>
					</button>

					<button
						@click="handleExecute"
						:disabled="!dbStore.isReady"
						title="Esegui query (Cmd + Invio)"
						class="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shadow-sm disabled:opacity-40 cursor-pointer"
					>
						<Play :size="13" class="fill-current" />
						<span>Esegui Query</span>
					</button>
				</div>
			</div>

			<!-- Area CodeMirror (supporta Cmd+Invio / Ctrl+Invio) -->
			<div
				class="flex-1 overflow-hidden"
				@keydown.meta.enter.prevent="handleExecute"
				@keydown.ctrl.enter.prevent="handleExecute"
			>
				<SqlEditor v-model="dbStore.activeQuery" />
			</div>

			<!-- Pannello Pieghevole: Scheda Concetto & Mini-Sfide -->
			<div
				class="border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950/80 shrink-0 transition-colors duration-300"
			>
				<button
					@click="isGuideOpen = !isGuideOpen"
					class="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors cursor-pointer"
				>
					<span class="flex items-center gap-2">
						<BookOpen :size="14" class="text-emerald-500" />
						<span
							>Guida & Sfide:
							{{ dbStore.activeConcept.title }}</span
						>
					</span>
					<component
						:is="isGuideOpen ? ChevronDown : ChevronUp"
						:size="15"
						class="text-gray-400"
					/>
				</button>

				<div
					v-if="isGuideOpen"
					class="px-4 pb-4 space-y-3 max-h-56 overflow-y-auto"
				>
					<p
						class="text-xs text-gray-600 dark:text-gray-400 leading-relaxed"
					>
						{{ dbStore.activeConcept.summary }}
					</p>

					<div
						v-if="dbStore.activeConcept.challenges.length > 0"
						class="space-y-2"
					>
						<div
							v-for="(challenge, idx) in dbStore.activeConcept
								.challenges"
							:key="challenge.id"
							class="p-2.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-1.5"
						>
							<div class="flex items-start justify-between gap-2">
								<p
									class="text-xs text-gray-800 dark:text-gray-200"
								>
									<span
										class="font-mono font-bold text-emerald-600 dark:text-emerald-400 mr-1.5"
									>
										#{{ idx + 1 }}
									</span>
									{{ challenge.prompt }}
								</p>
								<button
									@click="toggleHint(challenge.id)"
									class="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
								>
									<Lightbulb :size="12" />
									<span>{{
										visibleHints[challenge.id]
											? "Nascondi"
											: "Hint"
									}}</span>
								</button>
							</div>
							<p
								v-if="visibleHints[challenge.id]"
								class="text-[11px] font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 rounded border border-amber-200/60 dark:border-amber-800/40"
							>
								{{ challenge.hint }}
							</p>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- PANNELLO DESTRO: VISUALIZZATORE -->
		<div
			class="w-1/2 flex flex-col bg-gray-50 dark:bg-gray-950 transition-colors duration-300"
		>
			<TableVisualizer
				:table-name="dbStore.activeTable"
				:source-data="dbStore.sourceRows"
				:result-data="dbStore.results"
				:matched-ctids="dbStore.matchedCtids"
				:selected-columns="dbStore.queryMeta?.selectedColumns"
				:is-select-all="dbStore.queryMeta?.isSelectAll"
			>
				<template #hint>
					<div
						v-if="dbStore.currentError"
						class="inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-mono bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/60"
					>
						<AlertCircle :size="14" class="shrink-0" />
						<span>{{ dbStore.currentError }}</span>
					</div>
					<p v-else class="text-xs text-gray-400 dark:text-gray-500">
						Premi
						<kbd
							class="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						oppure clicca
						<strong class="text-gray-600 dark:text-gray-300"
							>Esegui Query</strong
						>.
					</p>
				</template>
			</TableVisualizer>
		</div>
	</div>
</template>
