<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
	Table,
	Key,
	ShieldCheck,
	ShieldAlert,
	Plus,
	Minus,
	Trash2,
	Database,
	ChevronDown,
	ChevronUp,
	Code2,
	Info,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { TableSchema, TableColumnSchema } from "../../services/db";
import type { DbErrorInfo } from "../../store/useDbStore";

type ColumnDiffStatus = "unchanged" | "added" | "modified" | "dropped";

interface DisplayColumn {
	status: ColumnDiffStatus;
	column: TableColumnSchema;
	changes: string[];
}

const props = defineProps<{
	schema: TableSchema | null;
	previousSchema: TableSchema | null;
	publicTables: string[];
	activeTable: string;
	statementType?: string;
	dbError?: DbErrorInfo | null;
}>();

const { t } = useI18n();
const showTechDetails = ref(false);

watch(
	() => props.dbError?.violatedConstraintType,
	(violated) => {
		if (violated) {
			showTechDetails.value = true;
		}
	},
);

const isTableDropped = computed(
	() =>
		!props.schema &&
		props.statementType === "drop table" &&
		Boolean(props.previousSchema),
);

const isSkippedCreateTable = computed(
	() =>
		props.statementType === "create table" &&
		Boolean(props.schema) &&
		Boolean(props.previousSchema) &&
		props.previousSchema?.tableName === props.schema?.tableName,
);

const formatDataType = (raw: string): string => {
	const lower = raw.toLowerCase().trim();
	if (lower.startsWith("character varying")) {
		return lower.replace("character varying", "VARCHAR").toUpperCase();
	}
	if (lower === "integer") return "INT";
	if (lower === "boolean") return "BOOLEAN";
	if (lower === "timestamp with time zone") return "TIMESTAMPTZ";
	if (lower === "timestamp without time zone") return "TIMESTAMP";
	return raw.toUpperCase();
};

const formatDefaultValue = (raw: string | null): string | null => {
	if (!raw) return null;
	if (raw.startsWith("nextval(")) return t("visualizers.schema.autoIncrement");
	return raw
		.replace(/::character varying/g, "")
		.replace(/::text/g, "")
		.replace(/::numeric/g, "")
		.replace(/::integer/g, "");
};

const formatConstraintDef = (raw: string): string => {
	return raw
		.replace(/::character varying/g, "")
		.replace(/::text/g, "")
		.replace(/::numeric/g, "")
		.replace(/::integer/g, "");
};

const displayColumns = computed<DisplayColumn[]>(() => {
	if (!props.schema) return [];

	const prev = props.previousSchema;
	const isNewTable = props.statementType === "create table" && !prev;
	const isSameTableDiff = Boolean(
		prev && prev.tableName === props.schema.tableName,
	);

	const prevMap = new Map<string, TableColumnSchema>();
	if (isSameTableDiff && prev) {
		for (const col of prev.columns) {
			prevMap.set(col.name, col);
		}
	}

	const list: DisplayColumn[] = props.schema.columns.map((col) => {
		if (isNewTable) {
			return {
				status: "added",
				column: col,
				changes: [t("visualizers.schema.newColumn")],
			};
		}

		if (isSameTableDiff) {
			const oldCol = prevMap.get(col.name);
			if (!oldCol) {
				return {
					status: "added",
					column: col,
					changes: [t("visualizers.schema.columnAdded")],
				};
			}

			const changes: string[] = [];
			if (oldCol.dataType !== col.dataType) {
				changes.push(
					t("visualizers.schema.typeChanged", {
						before: formatDataType(oldCol.dataType),
						after: formatDataType(col.dataType),
					}),
				);
			}
			if (oldCol.notNull !== col.notNull) {
				changes.push(
					col.notNull
						? t("visualizers.schema.madeRequired")
						: t("visualizers.schema.madeOptional"),
				);
			}
			if (oldCol.defaultValue !== col.defaultValue) {
				changes.push(
					t("visualizers.schema.defaultChanged", {
						before:
							formatDefaultValue(oldCol.defaultValue) ??
							t("common.none"),
						after:
							formatDefaultValue(col.defaultValue) ??
							t("common.none"),
					}),
				);
			}
			if (oldCol.isUnique !== col.isUnique) {
				changes.push(
					col.isUnique
						? t("visualizers.schema.uniqueAdded")
						: t("visualizers.schema.uniqueRemoved"),
				);
			}
			if (
				oldCol.checkExpressions.join("|") !==
				col.checkExpressions.join("|")
			) {
				changes.push(t("visualizers.schema.checkUpdated"));
			}

			return {
				status: changes.length > 0 ? "modified" : "unchanged",
				column: col,
				changes,
			};
		}

		return { status: "unchanged", column: col, changes: [] };
	});

	if (isSameTableDiff && prev) {
		const currentNames = new Set(props.schema.columns.map((c) => c.name));
		for (const oldCol of prev.columns) {
			if (!currentNames.has(oldCol.name)) {
				list.push({
					status: "dropped",
					column: oldCol,
					changes: [t("visualizers.schema.columnRemoved")],
				});
			}
		}
	}

	return list;
});

const violatedColumns = computed<Set<string>>(() => {
	const set = new Set<string>();
	const err = props.dbError;
	if (!err || !err.violatedConstraintType) return set;

	if (err.column) {
		set.add(err.column);
	}
	if (err.constraint && props.schema) {
		const con = props.schema.constraints.find(
			(c) => c.name === err.constraint,
		);
		if (con) {
			con.columns.forEach((c) => set.add(c));
		}
	}
	return set;
});

const isConstraintViolated = (
	constraintName: string,
	constraintType: string,
): boolean => {
	const err = props.dbError;
	if (!err || !err.violatedConstraintType) return false;
	if (err.constraint) return err.constraint === constraintName;
	return err.violatedConstraintType === constraintType;
};

const isColBadgeViolated = (
	colName: string,
	badgeType: "UNIQUE" | "NOT NULL" | "CHECK" | "FOREIGN KEY",
): boolean => {
	const err = props.dbError;
	if (!err || err.violatedConstraintType !== badgeType) return false;
	if (violatedColumns.value.size > 0) {
		return violatedColumns.value.has(colName);
	}
	return true;
};

const getRowStyle = (status: ColumnDiffStatus) => {
	switch (status) {
		case "added":
			return "bg-emerald-50/70 dark:bg-emerald-950/30 border-l-2 border-l-emerald-500";
		case "modified":
			return "bg-amber-50/70 dark:bg-amber-950/30 border-l-2 border-l-amber-500";
		case "dropped":
			return "bg-red-50/70 dark:bg-red-950/30 border-l-2 border-l-red-500 opacity-75 line-through";
		default:
			return "hover:bg-gray-50 dark:hover:bg-gray-800/40";
	}
};

const getSkeletonCellStyle = (status: ColumnDiffStatus) => {
	switch (status) {
		case "added":
			return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700";
		case "modified":
			return "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700";
		case "dropped":
			return "bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 opacity-70 line-through";
		default:
			return "bg-gray-50/70 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700/80";
	}
};
</script>

<template>
	<div class="flex-1 p-6 overflow-y-auto flex flex-col gap-5 items-center">
		<!-- Tabelle presenti nel database -->
		<div
			v-if="publicTables.length > 0"
			class="w-full max-w-2xl shrink-0 flex items-center gap-2 flex-wrap text-xs"
		>
			<span
				class="inline-flex items-center gap-1.5 font-semibold text-gray-500 dark:text-gray-400"
			>
				<Database :size="13" />
				<span>{{ t("visualizers.schema.createdTables") }}</span>
			</span>
			<span
				v-for="tbl in publicTables"
				:key="tbl"
				class="px-2 py-0.5 rounded font-mono text-[11px] border"
				:class="
					tbl === activeTable
						? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700 font-semibold'
						: 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-800'
				"
			>
				{{ tbl }}
			</span>
		</div>

		<!-- AVVISO DIDATTICO: CREATE TABLE IF NOT EXISTS SALTATO -->
		<div
			v-if="isSkippedCreateTable && schema"
			class="w-full max-w-2xl shrink-0 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
		>
			<Info
				:size="16"
				class="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
			/>
			<div class="space-y-1 leading-relaxed">
				<p class="font-semibold">
					{{ t("visualizers.schema.skippedTitlePrefix") }}
					<code class="font-mono">{{ schema.tableName }}</code>
					{{ t("visualizers.schema.skippedTitleMid") }}
					<code class="font-mono">IF NOT EXISTS</code>
					{{ t("visualizers.schema.skippedTitleSuffix") }}
				</p>
				<p class="text-[11px] opacity-90">
					{{ t("visualizers.schema.skippedBodyPrefix") }}
					<code class="font-mono">CREATE TABLE IF NOT EXISTS</code>.
					{{ t("visualizers.schema.skippedBodyUse") }}
					<code class="font-mono font-semibold"
						>ALTER TABLE {{ schema.tableName }} ADD COLUMN
						...;</code
					>
					{{ t("visualizers.schema.skippedBodyOr") }}
					<code class="font-mono"
						>DROP TABLE {{ schema.tableName }};</code
					>
					{{ t("visualizers.schema.skippedBodyEnd") }}
				</p>
			</div>
		</div>

		<!-- STATO: TABELLA ELIMINATA (DROP TABLE) -->
		<div
			v-if="isTableDropped && previousSchema"
			class="w-full max-w-2xl shrink-0 rounded-xl border border-red-300 dark:border-red-800/70 bg-white dark:bg-gray-900 shadow-sm overflow-hidden"
		>
			<div
				class="px-4 py-3 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-800/60 flex items-center justify-between"
			>
				<div
					class="flex items-center gap-2 text-red-700 dark:text-red-400 text-xs font-semibold font-mono"
				>
					<Trash2 :size="14" />
					<span>{{
						t("visualizers.schema.droppedTitle", {
							table: previousSchema.tableName,
						})
					}}</span>
				</div>
				<span
					class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
				>
					{{ t("common.deletedBadge") }}
				</span>
			</div>
			<div class="p-4 space-y-2">
				<p class="text-xs text-gray-600 dark:text-gray-400">
					{{
						t("visualizers.schema.droppedSummaryPrefix", {
							count: previousSchema.columns.length,
						})
					}}
					<code class="font-mono font-semibold">{{
						previousSchema.tableName
					}}</code>
					{{ t("visualizers.schema.droppedSummaryEnd") }}
				</p>
				<div class="flex flex-wrap gap-1.5 pt-1">
					<span
						v-for="col in previousSchema.columns"
						:key="col.name"
						class="px-2 py-0.5 rounded text-[11px] font-mono line-through bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200/70 dark:border-red-800/50"
					>
						{{ col.name }} ({{ formatDataType(col.dataType) }})
					</span>
				</div>
			</div>
		</div>

		<!-- STATO: VISUALIZZAZIONE SCHEMA -->
		<template v-else-if="schema">
			<!-- 1. ANTEPRIMA ORIZZONTALE: SCHELETRO DELLA TABELLA -->
			<div
				class="w-full max-w-2xl shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden transition-colors duration-300"
			>
				<div
					class="px-4 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
				>
					<div class="flex items-center gap-2">
						<Table
							:size="14"
							class="text-emerald-600 dark:text-emerald-400"
						/>
						<span
							class="text-xs font-semibold text-gray-800 dark:text-gray-100"
						>
							{{ t("visualizers.schema.tableStructure") }}
							<code
								class="font-mono font-bold text-emerald-600 dark:text-emerald-400"
								>{{ schema.tableName }}</code
							>
						</span>
					</div>
					<span
						class="text-[11px] font-mono text-gray-500 dark:text-gray-400"
					>
						{{ schema.columns.length }}
						{{
							schema.columns.length === 1
								? t("common.column")
								: t("common.columns")
						}}
					</span>
				</div>

				<!-- Intestazioni Colonne affiancate -->
				<div class="p-4 overflow-x-auto">
					<div class="flex items-stretch gap-2 min-w-max">
						<div
							v-for="item in displayColumns"
							:key="'skel-' + item.column.name + item.status"
							class="min-w-[120px] flex-1 rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-all"
							:class="getSkeletonCellStyle(item.status)"
						>
							<div class="space-y-1">
								<div
									class="flex items-center justify-between gap-1.5"
								>
									<span
										class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1"
									>
										<Key
											v-if="item.column.isPrimaryKey"
											:size="11"
											class="text-amber-500 shrink-0"
										/>
										<span>{{ item.column.name }}</span>
									</span>
									<span
										v-if="item.status === 'added'"
										class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
									>
										{{ t("common.newBadge") }}
									</span>
									<span
										v-else-if="item.status === 'dropped'"
										class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
									>
										{{ t("common.removedBadge") }}
									</span>
								</div>
								<div
									class="font-mono text-[10px] text-sky-700 dark:text-sky-300"
								>
									{{ formatDataType(item.column.dataType) }}
								</div>
							</div>

							<!-- Placeholder riga dati -->
							<div
								class="pt-2 border-t border-dashed border-gray-300/70 dark:border-gray-700/70 text-[10px] font-mono text-gray-400 dark:text-gray-500"
							>
								{{
									formatDefaultValue(
										item.column.defaultValue,
									) || t("common.valuePlaceholder")
								}}
							</div>
						</div>
					</div>
				</div>
			</div>

			<!-- 2. DETTAGLIO COLONNE & REGOLE IN LINGUAGGIO CHIARO -->
			<div
				class="w-full max-w-2xl shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden transition-colors duration-300"
			>
				<div
					class="px-4 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
				>
					<span
						class="text-xs font-semibold text-gray-700 dark:text-gray-300"
					>
						{{ t("visualizers.schema.columnDetailsTitle") }}
					</span>
				</div>

				<div class="divide-y divide-gray-100 dark:divide-gray-800/80">
					<div
						v-for="item in displayColumns"
						:key="item.column.name + item.status"
						class="px-4 py-3 flex flex-col gap-1.5 transition-colors"
						:class="getRowStyle(item.status)"
					>
						<div
							class="flex items-center justify-between gap-3 flex-wrap"
						>
							<!-- Nome colonna + Tipo pulito -->
							<div class="flex items-center gap-2.5 min-w-0">
								<span
									class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
								>
									{{ item.column.name }}
								</span>
								<span
									class="px-1.5 py-0.5 rounded text-[11px] font-mono bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60"
								>
									{{ formatDataType(item.column.dataType) }}
								</span>

								<span
									v-if="item.status === 'added'"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
								>
									<Plus :size="10" />
									{{ t("common.addedLabel") }}
								</span>
								<span
									v-else-if="item.status === 'modified'"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"
								>
									{{ t("common.updatedBadge") }}
								</span>
								<span
									v-else-if="item.status === 'dropped'"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
								>
									<Minus :size="10" />
									{{ t("common.removedLabel") }}
								</span>
							</div>

							<!-- Badge Regole leggibili -->
							<div class="flex items-center gap-1.5 flex-wrap">
								<span
									v-if="item.column.isPrimaryKey"
									class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/60"
								>
									<Key :size="10" />
									{{ t("common.primaryKey") }}
								</span>

								<span
									v-if="
										item.column.notNull &&
										!item.column.isPrimaryKey
									"
									class="px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all"
									:class="
										isColBadgeViolated(
											item.column.name,
											'NOT NULL',
										)
											? 'bg-red-600 text-white border-red-400 ring-2 ring-red-500/50 animate-pulse'
											: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700'
									"
								>
									{{ t("common.required") }}
								</span>

								<span
									v-if="item.column.isUnique"
									class="px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all"
									:class="
										isColBadgeViolated(
											item.column.name,
											'UNIQUE',
										)
											? 'bg-red-600 text-white border-red-400 ring-2 ring-red-500/50 animate-pulse'
											: 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 border-purple-300/70 dark:border-purple-700/60'
									"
								>
									{{ t("common.unique") }}
								</span>

								<span
									v-if="
										item.column.checkExpressions.length > 0
									"
									:title="
										item.column.checkExpressions
											.map(formatConstraintDef)
											.join(' | ')
									"
									class="px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all"
									:class="
										isColBadgeViolated(
											item.column.name,
											'CHECK',
										)
											? 'bg-red-600 text-white border-red-400 ring-2 ring-red-500/50 animate-pulse'
											: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-700/60'
									"
								>
									{{ t("common.checkRule") }}
								</span>

								<span
									v-if="item.column.isForeignKey"
									class="px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all"
									:class="
										isColBadgeViolated(
											item.column.name,
											'FOREIGN KEY',
										)
											? 'bg-red-600 text-white border-red-400 ring-2 ring-red-500/50 animate-pulse'
											: 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border-indigo-300/70 dark:border-indigo-700/60'
									"
								>
									{{ t("common.foreignKey") }}
								</span>

								<span
									v-if="
										formatDefaultValue(
											item.column.defaultValue,
										)
									"
									class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
								>
									{{ t("common.defaultLabel") }}:
									{{
										formatDefaultValue(
											item.column.defaultValue,
										)
									}}
								</span>
							</div>
						</div>

						<!-- Mostra la formula CHECK in chiaro se presente -->
						<div
							v-if="item.column.checkExpressions.length > 0"
							class="flex flex-wrap gap-1.5"
						>
							<span
								v-for="expr in item.column.checkExpressions"
								:key="expr"
								class="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200/70 dark:border-emerald-800/50"
							>
								{{ formatConstraintDef(expr) }}
							</span>
						</div>

						<!-- Note modifiche colonna -->
						<div
							v-if="
								item.changes.length > 0 &&
								item.status === 'modified'
							"
							class="flex flex-wrap gap-1.5"
						>
							<span
								v-for="ch in item.changes"
								:key="ch"
								class="text-[11px] font-mono text-amber-700 dark:text-amber-300"
							>
								{{ ch }}
							</span>
						</div>
					</div>
				</div>
			</div>

			<!-- 3. PANNELLO COLLASSABILE: DETTAGLI TECNICI POSTGRESQL (pg_constraint) -->
			<div
				v-if="schema.constraints.length > 0"
				class="w-full max-w-2xl shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden"
			>
				<button
					@click="showTechDetails = !showTechDetails"
					class="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-900/70 hover:bg-gray-100 dark:hover:bg-gray-800/60 flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
				>
					<span class="flex items-center gap-2">
						<Code2 :size="13" />
						<span>{{
							t("visualizers.schema.techDetailsToggle", {
								count: schema.constraints.length,
							})
						}}</span>
					</span>
					<component
						:is="showTechDetails ? ChevronUp : ChevronDown"
						:size="14"
					/>
				</button>

				<div
					v-if="showTechDetails"
					class="divide-y divide-gray-100 dark:divide-gray-800/80 border-t border-gray-200 dark:border-gray-800"
				>
					<div
						v-for="con in schema.constraints"
						:key="con.name"
						class="px-4 py-2.5 flex items-start justify-between gap-3 text-xs transition-colors"
						:class="
							isConstraintViolated(con.name, con.type)
								? 'bg-red-50 dark:bg-red-950/50 border-l-2 border-l-red-500'
								: ''
						"
					>
						<div class="space-y-0.5 min-w-0">
							<div class="flex items-center gap-2">
								<component
									:is="
										isConstraintViolated(con.name, con.type)
											? ShieldAlert
											: ShieldCheck
									"
									:size="13"
									:class="
										isConstraintViolated(con.name, con.type)
											? 'text-red-500 animate-pulse'
											: 'text-emerald-500'
									"
								/>
								<span
									class="font-mono font-semibold text-gray-800 dark:text-gray-200 truncate"
								>
									{{ con.name }}
								</span>
							</div>
							<p
								class="font-mono text-[11px] text-gray-500 dark:text-gray-400 pl-5 break-all"
							>
								{{ formatConstraintDef(con.definition) }}
							</p>
						</div>
						<span
							class="shrink-0 px-2 py-0.5 rounded text-[10px] font-mono font-bold"
							:class="
								isConstraintViolated(con.name, con.type)
									? 'bg-red-600 text-white'
									: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
							"
						>
							{{ con.type }}
						</span>
					</div>
				</div>
			</div>
		</template>

		<!-- STATO VUOTO -->
		<div
			v-else
			class="w-full max-w-2xl shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			{{ t("visualizers.schema.emptyPrefix") }}
			<code class="font-mono">CREATE TABLE</code>
			{{ t("visualizers.schema.emptySuffix") }}
		</div>

		<!-- Slot Messaggi / Errori -->
		<div class="w-full max-w-2xl shrink-0 text-center">
			<slot name="hint" />
		</div>
	</div>
</template>
