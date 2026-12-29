<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type {
	ForeignKeyRelation,
	TableSchema,
	TableSnapshot,
} from "../../../services/db";
import type { DbErrorInfo, RowDiff } from "../../../store/useDbStore";
import RelationErMapCard from "./RelationErMapCard.vue";
import RelationFkErrorBanner from "./RelationFkErrorBanner.vue";
import RelationPropagationSummary from "./RelationPropagationSummary.vue";
import RelationTableCard from "./RelationTableCard.vue";
import {
	buildRelationGraphMeta,
	findBlockedRelation,
	getPrimaryKeyCol,
	getPropagationEffectForTable,
	getTableDiffCounts,
	getTableRoleLabel,
	isFkErrorInfo,
	isFkRelatedToParentSelection,
	isJunctionTable,
	isParentTable,
	isRelationTriggered,
} from "./relationModel";
import type {
	ErEdgeVisualState,
	ModifiedTableSummary,
	ParentSelection,
} from "./types";

const props = withDefaults(
	defineProps<{
		tablesData: Record<string, TableSnapshot>;
		tablesSchemas: Record<string, TableSchema>;
		foreignKeys: ForeignKeyRelation[];
		tablesDmlDiffs: Record<string, RowDiff[]>;
		lastError?: DbErrorInfo | null;
		activeTable?: string;
	}>(),
	{
		lastError: null,
		activeTable: "",
	},
);

const { t } = useI18n();

const hoveredParent = ref<ParentSelection | null>(null);
const pinnedParent = ref<ParentSelection | null>(null);
const hoveredFkName = ref<string | null>(null);
const pinnedFkName = ref<string | null>(null);
const hoveredTableNode = ref<string | null>(null);

const activeParentSelection = computed<ParentSelection | null>(
	() => pinnedParent.value ?? hoveredParent.value,
);

const activeFkSelection = computed<string | null>(
	() => pinnedFkName.value ?? hoveredFkName.value,
);

const clearSelection = () => {
	pinnedParent.value = null;
	hoveredParent.value = null;
	pinnedFkName.value = null;
	hoveredFkName.value = null;
	hoveredTableNode.value = null;
};

watch(
	() => [props.tablesDmlDiffs, props.foreignKeys],
	() => {
		if (pinnedParent.value) {
			const sel = pinnedParent.value;
			const stillExists = (props.tablesData[sel.tableName]?.rows ?? []).some(
				(r) =>
					r[sel.pkCol] !== null &&
					r[sel.pkCol] !== undefined &&
					String(r[sel.pkCol]) === sel.value,
			);
			if (!stillExists) pinnedParent.value = null;
		}
		if (
			pinnedFkName.value &&
			!props.foreignKeys.some((fk) => fk.constraintName === pinnedFkName.value)
		) {
			pinnedFkName.value = null;
		}
	},
	{ deep: true },
);

const isFkError = computed(() => isFkErrorInfo(props.lastError));

const blockedRelation = computed<ForeignKeyRelation | null>(() =>
	findBlockedRelation(props.lastError, props.foreignKeys),
);

const graphMeta = computed(() =>
	buildRelationGraphMeta(
		props.tablesData,
		props.tablesSchemas,
		props.foreignKeys,
	),
);

const hasBlockedSpotlight = computed(() => Boolean(blockedRelation.value));

const hasPropagationSpotlight = computed(
	() =>
		!hasBlockedSpotlight.value &&
		props.foreignKeys.some((fk) =>
			isRelationTriggered(fk, props.tablesDmlDiffs),
		),
);

const hasInteractiveFocus = computed(() =>
	Boolean(
		activeFkSelection.value ||
			activeParentSelection.value ||
			hoveredTableNode.value,
	),
);

const isRelationBlocked = (fk: ForeignKeyRelation): boolean =>
	blockedRelation.value?.constraintName === fk.constraintName;

const getErEdgeVisualState = (fk: ForeignKeyRelation): ErEdgeVisualState => {
	if (isRelationBlocked(fk)) return "blocked";
	if (isRelationTriggered(fk, props.tablesDmlDiffs)) {
		if (fk.onDelete === "CASCADE") return "cascade";
		if (fk.onDelete === "SET NULL") return "set-null";
		if (fk.onDelete === "SET DEFAULT") return "set-default";
	}
	if (
		activeFkSelection.value === fk.constraintName ||
		isFkRelatedToParentSelection(fk, activeParentSelection.value, props.tablesData) ||
		hoveredTableNode.value === fk.sourceTable ||
		hoveredTableNode.value === fk.targetTable
	) {
		return "highlight";
	}
	return "normal";
};

const isErEdgeDimmed = (fk: ForeignKeyRelation): boolean => {
	if (activeFkSelection.value) {
		return activeFkSelection.value !== fk.constraintName;
	}
	if (activeParentSelection.value) {
		return !isFkRelatedToParentSelection(
			fk,
			activeParentSelection.value,
			props.tablesData,
		);
	}
	if (hoveredTableNode.value) {
		return (
			hoveredTableNode.value !== fk.sourceTable &&
			hoveredTableNode.value !== fk.targetTable
		);
	}
	if (hasBlockedSpotlight.value) return !isRelationBlocked(fk);
	if (hasPropagationSpotlight.value) {
		return !isRelationTriggered(fk, props.tablesDmlDiffs);
	}
	return false;
};

const isErNodeDimmed = (tableName: string): boolean => {
	if (hasInteractiveFocus.value) {
		if (hoveredTableNode.value) {
			if (hoveredTableNode.value === tableName) return false;
			return !props.foreignKeys.some(
				(fk) =>
					(fk.sourceTable === hoveredTableNode.value &&
						fk.targetTable === tableName) ||
					(fk.targetTable === hoveredTableNode.value &&
						fk.sourceTable === tableName),
			);
		}
		if (activeFkSelection.value) {
			const fk = props.foreignKeys.find(
				(r) => r.constraintName === activeFkSelection.value,
			);
			if (fk) {
				return fk.sourceTable !== tableName && fk.targetTable !== tableName;
			}
		}
		if (activeParentSelection.value) {
			if (activeParentSelection.value.tableName === tableName) return false;
			return !props.foreignKeys.some(
				(fk) =>
					fk.sourceTable === tableName &&
					isFkRelatedToParentSelection(
						fk,
						activeParentSelection.value,
						props.tablesData,
					),
			);
		}
		return false;
	}
	if (hasBlockedSpotlight.value && blockedRelation.value) {
		return (
			blockedRelation.value.sourceTable !== tableName &&
			blockedRelation.value.targetTable !== tableName
		);
	}
	if (hasPropagationSpotlight.value) {
		return !getTableDiffCounts(props.tablesDmlDiffs, tableName).hasAny;
	}
	return false;
};

const isTableHighlightedByEr = (tableName: string): boolean => {
	if (hoveredTableNode.value === tableName) return true;
	if (activeFkSelection.value) {
		const fk = props.foreignKeys.find(
			(r) => r.constraintName === activeFkSelection.value,
		);
		if (fk && (fk.sourceTable === tableName || fk.targetTable === tableName)) {
			return true;
		}
	}
	return false;
};

const isTableInvolvedInFkError = (tableName: string): boolean => {
	if (!blockedRelation.value) return false;
	return (
		blockedRelation.value.sourceTable === tableName ||
		blockedRelation.value.targetTable === tableName
	);
};

const modifiedTableSummaries = computed<ModifiedTableSummary[]>(() =>
	graphMeta.value.orderedTables
		.filter((tbl) => getTableDiffCounts(props.tablesDmlDiffs, tbl).hasAny)
		.map((tbl) => ({
			tableName: tbl,
			counts: getTableDiffCounts(props.tablesDmlDiffs, tbl),
			propagation: getPropagationEffectForTable(
				tbl,
				props.activeTable,
				props.foreignKeys,
				props.tablesDmlDiffs,
			),
		})),
);

const getOutgoingFks = (tableName: string): ForeignKeyRelation[] =>
	props.foreignKeys.filter((fk) => fk.sourceTable === tableName);

const handleParentRowEnter = (tableName: string, row: Record<string, any>) => {
	if (!isParentTable(graphMeta.value, tableName)) return;
	const pkCol = getPrimaryKeyCol(props.tablesSchemas, tableName);
	if (!pkCol || row[pkCol] === null || row[pkCol] === undefined) return;
	hoveredParent.value = { tableName, pkCol, value: String(row[pkCol]) };
};

const handleParentRowLeave = () => {
	hoveredParent.value = null;
};

const handleParentRowClick = (tableName: string, row: Record<string, any>) => {
	if (!isParentTable(graphMeta.value, tableName)) return;
	const pkCol = getPrimaryKeyCol(props.tablesSchemas, tableName);
	if (!pkCol || row[pkCol] === null || row[pkCol] === undefined) return;
	const val = String(row[pkCol]);
	if (
		pinnedParent.value?.tableName === tableName &&
		pinnedParent.value?.pkCol === pkCol &&
		pinnedParent.value?.value === val
	) {
		pinnedParent.value = null;
	} else {
		pinnedFkName.value = null;
		pinnedParent.value = { tableName, pkCol, value: val };
	}
};

const togglePinFk = (constraintName: string) => {
	if (pinnedFkName.value === constraintName) {
		pinnedFkName.value = null;
	} else {
		pinnedParent.value = null;
		pinnedFkName.value = constraintName;
	}
};
</script>

<template>
	<div class="flex-1 p-5 overflow-y-auto flex flex-col gap-4">
		<!-- 1. RICHIAMO VISIVO ERRORE SQLSTATE 23503 / 23001 -->
		<RelationFkErrorBanner
			v-if="isFkError && lastError"
			:last-error="lastError"
			:blocked-relation="blockedRelation"
		/>

		<!-- 2. MAPPA ER SVG LIVE DELLE RELAZIONI PK ↔ FK -->
		<RelationErMapCard
			:graph-meta="graphMeta"
			:tables-data="tablesData"
			:tables-schemas="tablesSchemas"
			:tables-dml-diffs="tablesDmlDiffs"
			:foreign-keys="foreignKeys"
			:last-error="lastError"
			:pinned-parent="pinnedParent"
			:pinned-fk-name="pinnedFkName"
			:active-parent-selection="activeParentSelection"
			:active-fk-selection="activeFkSelection"
			:hovered-table-node="hoveredTableNode"
			:get-er-edge-visual-state="getErEdgeVisualState"
			:is-er-edge-dimmed="isErEdgeDimmed"
			:is-er-node-dimmed="isErNodeDimmed"
			:is-table-highlighted-by-er="isTableHighlightedByEr"
			:is-table-involved-in-fk-error="isTableInvolvedInFkError"
			@clear-selection="clearSelection"
			@hover-node="hoveredTableNode = $event"
			@hover-fk="hoveredFkName = $event"
			@toggle-pin-fk="togglePinFk"
		/>

		<!-- 3. RIEPILOGO PROPAGAZIONE MUTAZIONE MULTI-TABELLA -->
		<RelationPropagationSummary :summaries="modifiedTableSummaries" />

		<!-- 4. STACK VERTICALE A PIENA LARGHEZZA (PADRI → FIGLIE → PONTE M:N) -->
		<div
			v-if="graphMeta.orderedTables.length > 0"
			class="shrink-0 flex flex-col gap-3.5"
		>
			<RelationTableCard
				v-for="tbl in graphMeta.orderedTables"
				:key="tbl"
				:table-name="tbl"
				:is-parent="isParentTable(graphMeta, tbl)"
				:is-junction="isJunctionTable(graphMeta, tbl)"
				:role-label="getTableRoleLabel(graphMeta, tbl)"
				:outgoing-fks="getOutgoingFks(tbl)"
				:propagation-effect="
					getPropagationEffectForTable(
						tbl,
						activeTable,
						foreignKeys,
						tablesDmlDiffs,
					)
				"
				:diff-counts="getTableDiffCounts(tablesDmlDiffs, tbl)"
				:table-diffs="tablesDmlDiffs[tbl] ?? []"
				:rows="tablesData[tbl]?.rows ?? []"
				:tables-schemas="tablesSchemas"
				:tables-data="tablesData"
				:tables-dml-diffs="tablesDmlDiffs"
				:foreign-keys="foreignKeys"
				:active-table="activeTable"
				:active-parent-selection="activeParentSelection"
				:active-fk-selection="activeFkSelection"
				:blocked-constraint-name="blockedRelation?.constraintName ?? null"
				:is-in-fk-error="isTableInvolvedInFkError(tbl)"
				:is-highlighted-by-er="isTableHighlightedByEr(tbl)"
				@hover-fk="hoveredFkName = $event"
				@toggle-pin-fk="togglePinFk"
				@parent-row-enter="handleParentRowEnter(tbl, $event)"
				@parent-row-leave="handleParentRowLeave"
				@parent-row-click="handleParentRowClick(tbl, $event)"
			/>
		</div>

		<!-- STATO VUOTO -->
		<div
			v-else
			class="shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.relation.noTablesPrefix") }}
			<code class="font-mono">public</code>{{
				t("visualizers.relation.emptySchemaMid")
			}}
			<code class="font-mono">CREATE TABLE</code>.
		</div>

		<!-- SLOT HINT / ERRORI -->
		<div class="shrink-0 text-center">
			<slot name="hint" />
		</div>
	</div>
</template>
