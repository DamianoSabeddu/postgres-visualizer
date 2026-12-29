<script setup lang="ts">
import { ref } from "vue";
import { GitBranch, Link2, MousePointerClick, X } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type {
	ForeignKeyRelation,
	TableSchema,
	TableSnapshot,
} from "../../../services/db";
import type { DbErrorInfo, RowDiff } from "../../../store/useDbStore";
import RelationErNodeCard from "./RelationErNodeCard.vue";
import RelationErSvgOverlay from "./RelationErSvgOverlay.vue";
import {
	formatRelationSignature,
	getErEdgeBadgeClass,
	getKeyColumnsForErNode,
	isJunctionTable,
} from "./relationModel";
import type {
	ErEdgeVisualState,
	ParentSelection,
	RelationGraphMeta,
} from "./types";
import { useRelationErOverlay } from "./useRelationErOverlay";

const props = defineProps<{
	graphMeta: RelationGraphMeta;
	tablesData: Record<string, TableSnapshot>;
	tablesSchemas: Record<string, TableSchema>;
	tablesDmlDiffs: Record<string, RowDiff[]>;
	foreignKeys: ForeignKeyRelation[];
	lastError: DbErrorInfo | null;
	pinnedParent: ParentSelection | null;
	pinnedFkName: string | null;
	activeParentSelection: ParentSelection | null;
	activeFkSelection: string | null;
	hoveredTableNode: string | null;
	getErEdgeVisualState: (fk: ForeignKeyRelation) => ErEdgeVisualState;
	isErEdgeDimmed: (fk: ForeignKeyRelation) => boolean;
	isErNodeDimmed: (tableName: string) => boolean;
	isTableHighlightedByEr: (tableName: string) => boolean;
	isTableInvolvedInFkError: (tableName: string) => boolean;
}>();

const emit = defineEmits<{
	(e: "clear-selection"): void;
	(e: "hover-node", tableName: string | null): void;
	(e: "hover-fk", constraintName: string | null): void;
	(e: "toggle-pin-fk", constraintName: string): void;
}>();

const { t } = useI18n();
const erContainerRef = ref<HTMLElement | null>(null);

const { computedErEdges, uniqueErPkPorts, prefersReducedMotion } =
	useRelationErOverlay({
		erContainerRef,
		getForeignKeys: () => props.foreignKeys,
		getTablesData: () => props.tablesData,
		getActiveParentSelection: () => props.activeParentSelection,
		getErEdgeVisualState: (fk) => props.getErEdgeVisualState(fk),
		isErEdgeDimmed: (fk) => props.isErEdgeDimmed(fk),
		watchSources: () => [
			props.foreignKeys,
			props.tablesData,
			props.tablesSchemas,
			props.tablesDmlDiffs,
			props.lastError,
			props.activeParentSelection,
			props.activeFkSelection,
			props.hoveredTableNode,
		],
	});
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden transition-colors duration-300"
	>
		<div
			class="px-4 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
		>
			<div
				class="flex items-center gap-2 text-xs font-semibold text-gray-800 dark:text-gray-100"
			>
				<GitBranch :size="14" class="text-emerald-500 shrink-0" />
				<span>{{ t("visualizers.relation.erMapTitle") }}</span>
			</div>
			<div class="flex items-center gap-2">
				<span
					v-if="pinnedParent || pinnedFkName"
					class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
				>
					<span v-if="pinnedParent">
						{{ pinnedParent.tableName }}.{{ pinnedParent.pkCol }}
						= {{ pinnedParent.value }}
					</span>
					<span v-else>{{ pinnedFkName }}</span>
					<button
						@click="emit('clear-selection')"
						:title="t('common.releaseSelection')"
						:aria-label="t('common.releaseSelection')"
						class="hover:text-emerald-950 dark:hover:text-white cursor-pointer"
					>
						<X :size="11" />
					</button>
				</span>
				<span class="text-[11px] font-mono text-gray-500 dark:text-gray-400">
					{{ foreignKeys.length }}
					{{
						foreignKeys.length === 1
							? t("common.relation")
							: t("common.relations")
					}}
				</span>
			</div>
		</div>

		<div
			v-if="graphMeta.orderedTables.length > 0"
			class="p-4 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] space-y-3"
		>
			<!-- Fallback mobile/schermi stretti -->
			<div v-if="foreignKeys.length > 0" class="flex flex-wrap gap-2 md:hidden">
				<button
					v-for="fk in foreignKeys"
					:key="'mob-fk-' + fk.constraintName"
					@click="emit('toggle-pin-fk', fk.constraintName)"
					class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold cursor-pointer"
					:class="getErEdgeBadgeClass(fk, getErEdgeVisualState(fk))"
				>
					<Link2 :size="10" />
					<span>{{ formatRelationSignature(fk) }}</span>
					<span>· {{ fk.onDelete }}</span>
				</button>
			</div>

			<!-- Wrapper scrollabile esterno: lo scroll orizzontale trascina insieme nodi e overlay SVG -->
			<div class="overflow-x-auto pb-1">
				<div
					ref="erContainerRef"
					class="relative min-w-full w-max mx-auto py-1"
				>
					<div
						class="grid grid-cols-1 gap-y-3 md:gap-y-0 items-center justify-center"
						:class="
							graphMeta.erColumns.hasJunction
								? 'md:grid-cols-[172px_124px_180px_124px_180px]'
								: 'md:grid-cols-[180px_136px_188px]'
						"
					>
						<!-- Colonna 1: Tabelle Padre -->
						<div class="md:col-start-1 self-center flex flex-col gap-3 min-w-0">
							<RelationErNodeCard
								v-for="tbl in graphMeta.erColumns.left"
								:key="'er-l-' + tbl"
								:table-name="tbl"
								variant="parent"
								:key-columns="getKeyColumnsForErNode(tablesSchemas, tbl)"
								:is-in-fk-error="isTableInvolvedInFkError(tbl)"
								:is-highlighted="
									isTableHighlightedByEr(tbl) ||
									activeParentSelection?.tableName === tbl
								"
								:is-dimmed="isErNodeDimmed(tbl)"
								@hover-node="emit('hover-node', $event)"
							/>
						</div>

						<!-- Colonna 3 (solo con Tabella Ponte M:N): Intermedie / Figlie -->
						<div
							v-if="graphMeta.erColumns.hasJunction"
							class="md:col-start-3 self-center flex flex-col gap-3 min-w-0"
						>
							<RelationErNodeCard
								v-for="tbl in graphMeta.erColumns.middle"
								:key="'er-m-' + tbl"
								:table-name="tbl"
								variant="child"
								:key-columns="getKeyColumnsForErNode(tablesSchemas, tbl)"
								:is-in-fk-error="isTableInvolvedInFkError(tbl)"
								:is-highlighted="isTableHighlightedByEr(tbl)"
								:is-dimmed="isErNodeDimmed(tbl)"
								@hover-node="emit('hover-node', $event)"
							/>
						</div>

						<!-- Ultima colonna: Figlie (2-tier) oppure Tabella Ponte M:N (3-tier) -->
						<div
							:class="
								graphMeta.erColumns.hasJunction
									? 'md:col-start-5'
									: 'md:col-start-3'
							"
							class="self-center flex flex-col gap-3 min-w-0"
						>
							<RelationErNodeCard
								v-for="tbl in graphMeta.erColumns.right"
								:key="'er-r-' + tbl"
								:table-name="tbl"
								:variant="
									isJunctionTable(graphMeta, tbl) ? 'junction' : 'child'
								"
								:key-columns="getKeyColumnsForErNode(tablesSchemas, tbl)"
								:is-in-fk-error="isTableInvolvedInFkError(tbl)"
								:is-highlighted="isTableHighlightedByEr(tbl)"
								:is-dimmed="isErNodeDimmed(tbl)"
								@hover-node="emit('hover-node', $event)"
							/>
						</div>
					</div>

					<RelationErSvgOverlay
						:computed-er-edges="computedErEdges"
						:unique-er-pk-ports="uniqueErPkPorts"
						:prefers-reduced-motion="prefersReducedMotion"
						@hover-fk="emit('hover-fk', $event)"
						@toggle-pin-fk="emit('toggle-pin-fk', $event)"
					/>
				</div>
			</div>

			<!-- Mini suggerimento interattivo -->
			<p
				v-if="foreignKeys.length > 0"
				class="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 pt-1"
			>
				<MousePointerClick :size="12" class="text-emerald-500 shrink-0" />
				<span>
					{{ t("visualizers.relation.interactiveHint") }}
				</span>
			</p>
		</div>

		<div
			v-else
			class="px-4 py-4 text-xs text-gray-500 dark:text-gray-400 text-center"
		>
			{{ t("visualizers.relation.noTablesPrefix") }}
			<code class="font-mono">public</code>.
		</div>
	</div>
</template>
