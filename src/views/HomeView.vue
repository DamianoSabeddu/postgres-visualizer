<script setup lang="ts">
import { ref, computed, watch } from "vue";
import {
	Play,
	RotateCcw,
	AlignLeft,
	AlertCircle,
	ShieldAlert,
	Lightbulb,
	ChevronDown,
	ChevronUp,
	BookOpen,
	Table,
	Layers,
	GitBranch,
	GitMerge,
	BarChart3,
	CheckCircle2,
	Maximize2,
	Minimize2,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { useDbStore } from "../store/useDbStore";
import { formatSql } from "../services/sqlFormatter";
import SqlEditor from "../components/editor/SqlEditor.vue";
import TableVisualizer from "../components/visualizer/TableVisualizer.vue";
import SchemaVisualizer from "../components/visualizer/SchemaVisualizer.vue";
import RelationVisualizer from "../components/visualizer/relation/RelationVisualizer.vue";
import JoinVisualizer from "../components/visualizer/join/JoinVisualizer.vue";
import GroupByVisualizer from "../components/visualizer/groupby/GroupByVisualizer.vue";

const { t } = useI18n();
const dbStore = useDbStore();
const isGuideOpen = ref(true);
const visibleHints = ref<Record<string, boolean>>({});
const activePanel = ref<"data" | "schema" | "relations" | "joins" | "groupby">(
	"data",
);
const isVisualizerExpanded = ref(false);

const isRelationsMode = computed(
	() => dbStore.activeConcept.visualizerMode === "relations",
);

const isJoinsMode = computed(
	() => dbStore.activeConcept.visualizerMode === "joins",
);

const isGroupByMode = computed(
	() => dbStore.activeConcept.visualizerMode === "groupby",
);

const isQueryDirty = computed(
	() =>
		!dbStore.lastExecutedSql.trim() ||
		dbStore.activeQuery.trim() !== dbStore.lastExecutedSql.trim(),
);

const totalChallenges = computed(
	() => dbStore.activeConcept.challenges.length,
);

const completedChallengesCount = computed(
	() =>
		dbStore.activeConcept.challenges.filter((c) =>
			dbStore.isChallengeCompleted(c.id),
		).length,
);

const allChallengesCompleted = computed(
	() =>
		totalChallenges.value > 0 &&
		completedChallengesCount.value === totalChallenges.value,
);

const addedSchemaColumns = computed<string[]>(() => {
	const current = dbStore.activeSchema;
	const prev = dbStore.previousSchema;
	if (!current || !prev || current.tableName !== prev.tableName) return [];
	const prevNames = new Set(prev.columns.map((c) => c.name));
	return current.columns
		.filter((c) => !prevNames.has(c.name))
		.map((c) => c.name);
});

watch(
	() => dbStore.activeConcept.id,
	() => {
		if (isGroupByMode.value) {
			activePanel.value = "groupby";
		} else if (isJoinsMode.value) {
			activePanel.value = "joins";
		} else if (isRelationsMode.value) {
			activePanel.value = "relations";
		} else if (dbStore.activeConcept.visualizerMode === "schema") {
			activePanel.value = "schema";
		} else if (dbStore.queryMeta?.operationCategory === "ddl") {
			activePanel.value = "schema";
		} else {
			activePanel.value = "data";
		}
	},
	{ immediate: true },
);

watch(
	() => dbStore.queryMeta,
	(meta) => {
		if (!meta) return;
		if (isRelationsMode.value || isJoinsMode.value || isGroupByMode.value) {
			return;
		}
		if (meta.operationCategory === "ddl") {
			activePanel.value = "schema";
		} else if (
			meta.operationCategory === "query" ||
			meta.operationCategory === "dml"
		) {
			activePanel.value = "data";
		}
	},
	{ immediate: true },
);

const handleExecute = async () => {
	await dbStore.runQuery(dbStore.activeQuery);
};

const handleFormat = () => {
	if (!dbStore.activeQuery.trim()) return;
	dbStore.activeQuery = formatSql(dbStore.activeQuery);
};

const handleEditorKeydown = (e: KeyboardEvent) => {
	if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
		e.preventDefault();
		handleExecute();
		return;
	}
	if (e.shiftKey && e.altKey && e.code === "KeyF") {
		e.preventDefault();
		handleFormat();
	}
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
			class="flex flex-col border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 transition-all duration-300"
			:class="isVisualizerExpanded ? 'w-1/2 lg:w-[35%]' : 'w-1/2'"
		>
			<!-- Barra Azioni Editor -->
			<div
				class="h-10 px-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0"
			>
				<span
					class="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
				>
					{{ t("lab.editorTitle") }}
				</span>

				<div class="flex items-center gap-2">
					<button
						@click="handleFormat"
						:disabled="!dbStore.activeQuery.trim()"
						:title="t('lab.formatTooltip')"
						class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
					>
						<AlignLeft :size="13" />
						<span>{{ t("common.format") }}</span>
					</button>

					<button
						@click="handleReset"
						:disabled="!dbStore.isReady"
						:title="t('lab.resetTooltip')"
						class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 cursor-pointer"
					>
						<RotateCcw :size="13" />
						<span>{{ t("common.resetDataset") }}</span>
					</button>

					<button
						@click="handleExecute"
						:disabled="!dbStore.isReady"
						:title="t('lab.runTooltip')"
						class="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shadow-sm disabled:opacity-40 cursor-pointer"
					>
						<Play :size="13" class="fill-current" />
						<span>{{ t("common.runQuery") }}</span>
					</button>
				</div>
			</div>

			<!-- Area CodeMirror (supporta Cmd+Invio / Ctrl+Invio e Shift+Alt+F) -->
			<div
				class="flex-1 min-h-[180px] overflow-hidden"
				@keydown="handleEditorKeydown"
			>
				<SqlEditor v-model="dbStore.activeQuery" />
			</div>

			<!-- Pannello Pieghevole: Scheda Concetto & Mini-Sfide -->
			<div
				class="border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950/80 shrink-0 transition-colors duration-300"
			>
				<button
					@click="isGuideOpen = !isGuideOpen"
					class="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors cursor-pointer"
				>
					<span class="flex items-center gap-2 min-w-0">
						<BookOpen :size="14" class="text-emerald-500 shrink-0" />
						<span class="truncate">{{
							t("lab.guideTitle", {
								title: dbStore.activeConcept.title,
							})
						}}</span>
					</span>
					<span class="flex items-center gap-2 shrink-0">
						<span
							v-if="totalChallenges > 0"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border transition-colors"
							:class="
								allChallengesCompleted
									? 'bg-emerald-600 text-white border-emerald-600'
									: completedChallengesCount > 0
										? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
										: 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300/70 dark:border-gray-700'
							"
						>
							<CheckCircle2
								v-if="allChallengesCompleted"
								:size="12"
							/>
							<span>{{
								t("lab.challengesProgress", {
									completed: completedChallengesCount,
									total: totalChallenges,
								})
							}}</span>
						</span>
						<component
							:is="isGuideOpen ? ChevronDown : ChevronUp"
							:size="15"
							class="text-gray-400"
						/>
					</span>
				</button>

				<div
					v-if="isGuideOpen"
					class="px-4 pb-4 flex flex-col gap-3 max-h-[46vh] overflow-y-auto"
				>
					<p
						class="text-xs text-gray-600 dark:text-gray-400 leading-relaxed shrink-0"
					>
						{{ dbStore.activeConcept.summary }}
					</p>

					<div
						v-if="dbStore.activeConcept.challenges.length > 0"
						class="flex flex-col gap-2 shrink-0"
					>
						<div
							v-for="(challenge, idx) in dbStore.activeConcept
								.challenges"
							:key="challenge.id"
							class="shrink-0 p-2.5 rounded-lg border space-y-1.5 transition-colors"
							:class="
								dbStore.isChallengeCompleted(challenge.id)
									? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/25'
									: 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900'
							"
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
								<div class="flex items-center gap-2 shrink-0">
									<span
										v-if="
											dbStore.isChallengeCompleted(
												challenge.id,
											)
										"
										class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
									>
										<CheckCircle2 :size="11" />
										<span>{{
											t("lab.challengeCompleted")
										}}</span>
									</span>
									<button
										@click="toggleHint(challenge.id)"
										class="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
									>
										<Lightbulb :size="12" />
										<span>{{
											visibleHints[challenge.id]
												? t("common.hide")
												: t("common.hint")
										}}</span>
									</button>
								</div>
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

		<!-- PANNELLO DESTRO: DISPATCHER VISUALIZZATORE -->
		<div
			class="flex flex-col bg-gray-50 dark:bg-gray-950 transition-all duration-300 overflow-hidden"
			:class="isVisualizerExpanded ? 'w-1/2 lg:w-[65%]' : 'w-1/2'"
		>
			<!-- Barra Header Visualizzatore + Tab Switcher -->
			<div
				class="h-10 px-4 border-b border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-gray-900/70 flex items-center justify-between gap-2 shrink-0"
			>
				<span
					class="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 truncate"
				>
					{{ t("lab.visualizerTitle") }}
				</span>

				<div class="flex items-center gap-2 shrink-0">
					<div
						class="inline-flex rounded-lg p-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
					>
						<button
							v-if="isGroupByMode"
							@click="activePanel = 'groupby'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activePanel === 'groupby'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<BarChart3 :size="12" />
							<span>{{ t("lab.tabs.groupby") }}</span>
							<span
								v-if="dbStore.dbError"
								class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"
							/>
						</button>

						<button
							v-if="isJoinsMode"
							@click="activePanel = 'joins'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activePanel === 'joins'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<GitMerge :size="12" />
							<span>{{ t("lab.tabs.joins") }}</span>
						</button>

						<button
							v-if="isRelationsMode"
							@click="activePanel = 'relations'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activePanel === 'relations'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<GitBranch :size="12" />
							<span>{{ t("lab.tabs.relations") }}</span>
							<span
								v-if="dbStore.dbError?.violatedConstraintType === 'FOREIGN KEY'"
								class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"
							/>
						</button>

						<button
							@click="activePanel = 'data'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activePanel === 'data'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<Table :size="12" />
							<span>{{ t("lab.tabs.data") }}</span>
						</button>

						<button
							@click="activePanel = 'schema'"
							class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
							:class="
								activePanel === 'schema'
									? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
									: 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
							"
						>
							<Layers :size="12" />
							<span>{{ t("lab.tabs.schema") }}</span>
							<span
								v-if="dbStore.dbError?.violatedConstraintType"
								class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"
							/>
						</button>
					</div>

					<button
						@click="isVisualizerExpanded = !isVisualizerExpanded"
						:title="
							isVisualizerExpanded
								? t('lab.restoreLayout')
								: t('lab.expandVisualizer')
						"
						:aria-label="
							isVisualizerExpanded
								? t('lab.restoreLayout')
								: t('lab.expandVisualizer')
						"
						class="hidden lg:inline-flex items-center justify-center p-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
					>
						<Minimize2 v-if="isVisualizerExpanded" :size="13" />
						<Maximize2 v-else :size="13" />
					</button>
				</div>
			</div>

			<!-- Visualizzatore Pipeline & Bucket (Fase 4.1) -->
			<GroupByVisualizer
				v-if="activePanel === 'groupby'"
				:source-rows="dbStore.sourceRows"
				:tables-data="dbStore.tablesData"
				:group-by-analysis="dbStore.groupByAnalysis"
				:group-by-pipeline-snapshot="dbStore.groupByPipelineSnapshot"
				:query-meta="dbStore.queryMeta"
				:query-result="dbStore.results"
				:last-error="dbStore.dbError"
				:last-sql="dbStore.lastExecutedSql"
				:is-query-dirty="isQueryDirty"
				:execution-id="dbStore.executionId"
				@switch-panel="activePanel = $event"
			>
				<template #hint>
					<p
						v-if="!dbStore.dbError && isQueryDirty"
						class="text-xs text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-3 py-1.5"
					>
						{{ t("lab.queryDirtyPrefix") }}
						<kbd
							class="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						{{ t("common.orClick") }}
						<strong class="font-semibold">{{
							t("common.runQuery")
						}}</strong>
						{{ t("lab.queryDirtySuffix") }}
					</p>
				</template>
			</GroupByVisualizer>

			<!-- Visualizzatore Flusso JOIN (Fase 3.2) -->
			<JoinVisualizer
				v-else-if="activePanel === 'joins'"
				:tables-data="dbStore.tablesData"
				:foreign-keys="dbStore.foreignKeys"
				:join-analysis="dbStore.joinAnalysis"
				:query-result="dbStore.results"
				:last-error="dbStore.dbError"
				:last-sql="dbStore.lastExecutedSql"
			>
				<template #hint>
					<div
						v-if="dbStore.dbError"
						class="w-full text-left p-3 rounded-lg text-xs font-mono bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 space-y-1"
					>
						<div class="flex items-center gap-2 font-bold">
							<ShieldAlert
								v-if="dbStore.dbError.violatedConstraintType"
								:size="14"
								class="shrink-0"
							/>
							<AlertCircle v-else :size="14" class="shrink-0" />
							<span v-if="dbStore.dbError.violatedConstraintType">
								{{
									t("lab.constraintViolated", {
										type: dbStore.dbError
											.violatedConstraintType,
										code: dbStore.dbError.code ?? "",
									})
								}}
							</span>
							<span v-else>{{ t("lab.sqlError") }}</span>
						</div>
						<p
							v-if="dbStore.dbError.friendlyExplanation"
							class="font-sans text-xs text-red-800 dark:text-red-200 leading-relaxed"
						>
							{{ dbStore.dbError.friendlyExplanation }}
						</p>
						<p class="text-[11px]">{{ dbStore.dbError.message }}</p>
						<p
							v-if="dbStore.dbError.detail"
							class="text-[11px] opacity-80"
						>
							{{ dbStore.dbError.detail }}
						</p>
					</div>
					<p v-else class="text-xs text-gray-400 dark:text-gray-500">
						{{ t("common.pressKeyPrefix") }}
						<kbd
							class="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						{{ t("common.orClick") }}
						<strong class="text-gray-600 dark:text-gray-300">{{
							t("common.runQuery")
						}}</strong
						>.
					</p>
				</template>
			</JoinVisualizer>

			<!-- Visualizzatore Relazioni Multi-Tabella (Fase 3.1) -->
			<RelationVisualizer
				v-else-if="activePanel === 'relations'"
				:tables-data="dbStore.tablesData"
				:tables-schemas="dbStore.tablesSchemas"
				:foreign-keys="dbStore.foreignKeys"
				:tables-dml-diffs="dbStore.tablesDmlDiffs"
				:last-error="dbStore.dbError"
				:active-table="dbStore.activeTable"
			>
				<template #hint>
					<div
						v-if="dbStore.dbError && dbStore.dbError.violatedConstraintType !== 'FOREIGN KEY'"
						class="w-full text-left p-3 rounded-lg text-xs font-mono bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 space-y-1"
					>
						<div class="flex items-center gap-2 font-bold">
							<ShieldAlert
								v-if="dbStore.dbError.violatedConstraintType"
								:size="14"
								class="shrink-0"
							/>
							<AlertCircle v-else :size="14" class="shrink-0" />
							<span v-if="dbStore.dbError.violatedConstraintType">
								{{
									t("lab.constraintViolated", {
										type: dbStore.dbError
											.violatedConstraintType,
										code: dbStore.dbError.code ?? "",
									})
								}}
							</span>
							<span v-else>{{ t("lab.sqlError") }}</span>
						</div>
						<p class="text-[11px]">{{ dbStore.dbError.message }}</p>
						<p
							v-if="dbStore.dbError.detail"
							class="text-[11px] opacity-80"
						>
							{{ dbStore.dbError.detail }}
						</p>
					</div>
					<p
						v-else-if="!dbStore.dbError"
						class="text-xs text-gray-400 dark:text-gray-500"
					>
						{{ t("common.pressKeyPrefix") }}
						<kbd
							class="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						{{ t("common.orClick") }}
						<strong class="text-gray-600 dark:text-gray-300">{{
							t("common.runQuery")
						}}</strong
						>.
					</p>
				</template>
			</RelationVisualizer>

			<!-- Visualizzatore Schema (DDL) -->
			<SchemaVisualizer
				v-else-if="activePanel === 'schema'"
				:schema="dbStore.activeSchema"
				:previous-schema="dbStore.previousSchema"
				:public-tables="dbStore.publicTables"
				:active-table="dbStore.activeTable"
				:statement-type="dbStore.queryMeta?.statementType"
				:db-error="dbStore.dbError"
			>
				<template #hint>
					<div
						v-if="dbStore.dbError"
						class="w-full text-left p-3 rounded-lg text-xs font-mono bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 space-y-1"
					>
						<div class="flex items-center gap-2 font-bold">
							<ShieldAlert
								v-if="dbStore.dbError.violatedConstraintType"
								:size="14"
								class="shrink-0"
							/>
							<AlertCircle v-else :size="14" class="shrink-0" />
							<span v-if="dbStore.dbError.violatedConstraintType">
								{{
									t("lab.constraintViolated", {
										type: dbStore.dbError
											.violatedConstraintType,
										code: dbStore.dbError.code ?? "",
									})
								}}
							</span>
							<span v-else>{{ t("lab.postgresError") }}</span>
						</div>
						<p
							v-if="dbStore.dbError.friendlyExplanation"
							class="font-sans text-xs text-red-800 dark:text-red-200 leading-relaxed"
						>
							{{ dbStore.dbError.friendlyExplanation }}
						</p>
						<p class="text-[11px]">{{ dbStore.dbError.message }}</p>
						<p
							v-if="dbStore.dbError.detail"
							class="text-[11px] opacity-80"
						>
							{{ dbStore.dbError.detail }}
						</p>
					</div>
					<p v-else class="text-xs text-gray-400 dark:text-gray-500">
						{{ t("common.pressKeyPrefix") }}
						<kbd
							class="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						{{ t("common.orClick") }}
						<strong class="text-gray-600 dark:text-gray-300">{{
							t("common.runQuery")
						}}</strong
						>.
					</p>
				</template>
			</SchemaVisualizer>

			<!-- Visualizzatore Dati (SELECT & DML Diff) -->
			<TableVisualizer
				v-else
				:table-name="dbStore.activeTable"
				:source-data="dbStore.sourceRows"
				:result-data="dbStore.results"
				:matched-ctids="dbStore.matchedCtids"
				:selected-columns="dbStore.queryMeta?.selectedColumns"
				:is-select-all="dbStore.queryMeta?.isSelectAll"
				:dml-diffs="dbStore.dmlDiffs"
				:statement-type="dbStore.queryMeta?.statementType"
				:operation-category="dbStore.queryMeta?.operationCategory"
				:added-columns="addedSchemaColumns"
				:has-returning="dbStore.queryMeta?.hasReturning"
				:affected-rows="dbStore.affectedRows"
			>
				<template #hint>
					<div
						v-if="dbStore.dbError"
						class="w-full text-left p-3 rounded-lg text-xs font-mono bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 space-y-1.5"
					>
						<div
							class="flex items-center justify-between gap-2 flex-wrap"
						>
							<div class="flex items-center gap-2 font-bold">
								<ShieldAlert
									v-if="
										dbStore.dbError.violatedConstraintType
									"
									:size="14"
									class="shrink-0"
								/>
								<AlertCircle
									v-else
									:size="14"
									class="shrink-0"
								/>
								<span
									v-if="
										dbStore.dbError.violatedConstraintType
									"
								>
									{{
										t("lab.constraintViolated", {
											type: dbStore.dbError
												.violatedConstraintType,
											code: dbStore.dbError.code ?? "",
										})
									}}
								</span>
								<span v-else>{{ t("lab.sqlError") }}</span>
							</div>

							<button
								v-if="dbStore.dbError.violatedConstraintType"
								@click="activePanel = 'schema'"
								class="px-2 py-0.5 rounded text-[11px] font-sans font-semibold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer"
							>
								{{ t("lab.inspectInSchema") }}
							</button>
						</div>
						<p
							v-if="dbStore.dbError.friendlyExplanation"
							class="font-sans text-xs text-red-800 dark:text-red-200 leading-relaxed"
						>
							{{ dbStore.dbError.friendlyExplanation }}
						</p>
						<p class="text-[11px]">{{ dbStore.dbError.message }}</p>
						<p
							v-if="dbStore.dbError.detail"
							class="text-[11px] opacity-80"
						>
							{{ dbStore.dbError.detail }}
						</p>
					</div>
					<p v-else class="text-xs text-gray-400 dark:text-gray-500">
						{{ t("common.pressKeyPrefix") }}
						<kbd
							class="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 font-mono text-[10px]"
							>⌘ + ↵</kbd
						>
						{{ t("common.orClick") }}
						<strong class="text-gray-600 dark:text-gray-300">{{
							t("common.runQuery")
						}}</strong
						>.
					</p>
				</template>
			</TableVisualizer>
		</div>
	</div>
</template>
