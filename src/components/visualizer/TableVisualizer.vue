<script setup lang="ts">
import { computed } from "vue";
import {
	Table,
	ArrowDown,
	ArrowRight,
	Plus,
	Minus,
	Sparkles,
	CheckCircle2,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { RowDiff } from "../../store/useDbStore";
import type { OperationCategory } from "../../services/ast";

const props = withDefaults(
	defineProps<{
		tableName: string;
		sourceData: Record<string, any>[];
		resultData: Record<string, any>[];
		matchedCtids?: Set<string>;
		selectedColumns?: string[];
		isSelectAll?: boolean;
		dmlDiffs?: RowDiff[];
		statementType?: string;
		operationCategory?: OperationCategory;
		addedColumns?: string[];
		hasReturning?: boolean;
		affectedRows?: number | null;
	}>(),
	{
		matchedCtids: () => new Set<string>(),
		selectedColumns: () => [],
		isSelectAll: false,
		dmlDiffs: () => [],
		statementType: "select",
		operationCategory: "query",
		addedColumns: () => [],
		hasReturning: false,
		affectedRows: null,
	},
);

const { t } = useI18n();

const isDmlMode = computed(() => props.dmlDiffs.length > 0);
const isDdlMode = computed(
	() => props.operationCategory === "ddl" && !isDmlMode.value,
);

const sourceColumns = computed<string[]>(() => {
	const sampleRow = isDmlMode.value
		? props.dmlDiffs[0]?.row
		: props.sourceData[0];
	if (!sampleRow) return [];
	return Object.keys(sampleRow).filter((k) => k !== "_ctid");
});

const resultColumns = computed<string[]>(() => {
	if (props.resultData.length > 0 && props.resultData[0]) {
		return Object.keys(props.resultData[0]).filter((k) => k !== "_ctid");
	}
	if (
		!isDmlMode.value &&
		!isDdlMode.value &&
		props.selectedColumns.length > 0
	) {
		return props.selectedColumns;
	}
	return [];
});

const diffCounts = computed(() => {
	let inserted = 0;
	let updated = 0;
	let deleted = 0;
	for (const d of props.dmlDiffs) {
		if (d.status === "inserted") inserted++;
		else if (d.status === "updated") updated++;
		else if (d.status === "deleted") deleted++;
	}
	return { inserted, updated, deleted };
});

const isColumnSelected = (col: string): boolean => {
	if (isDmlMode.value) return false;
	if (isDdlMode.value) return props.addedColumns.includes(col);
	if (props.isSelectAll) return true;
	return props.selectedColumns.includes(col);
};

const isRowMatched = (row: Record<string, any>): boolean => {
	if (isDdlMode.value) return true;
	if (!row._ctid) return false;
	return props.matchedCtids.has(row._ctid);
};

const formatValue = (val: unknown): string => {
	if (val === null || val === undefined) return "NULL";
	if (typeof val === "object") return JSON.stringify(val);
	return String(val);
};

const isNullValue = (val: unknown): boolean =>
	val === null || val === undefined;

const getDiffRowClass = (status: RowDiff["status"]): string => {
	switch (status) {
		case "inserted":
			return "bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100";
		case "updated":
			return "bg-amber-50/90 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100";
		case "deleted":
			return "bg-red-50/80 dark:bg-red-950/35 text-red-700 dark:text-red-300 opacity-75 line-through";
		default:
			return "text-gray-500 dark:text-gray-500 opacity-60";
	}
};
</script>

<template>
	<div class="flex-1 p-6 overflow-y-auto flex flex-col gap-5 items-center">
		<!-- TABELLA ORIGINE / TABELLA DIFF DML -->
		<div
			class="w-full max-w-2xl rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden transition-colors duration-300"
		>
			<div
				class="px-4 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 flex-wrap"
			>
				<div
					class="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
				>
					<Table
						:size="14"
						class="text-gray-500 dark:text-gray-400"
					/>
					<span>
						{{
							isDmlMode
								? t("visualizers.table.dmlMutation", {
										table: tableName,
									})
								: isDdlMode
									? t("visualizers.table.tableData", {
											table: tableName,
										})
									: t("visualizers.table.sourceTable", {
											table: tableName,
										})
						}}
					</span>
				</div>

				<!-- Contatori Diff (Modalità DML) -->
				<div
					v-if="isDmlMode"
					class="flex items-center gap-1.5 text-[10px] font-mono font-bold"
				>
					<span
						v-if="diffCounts.inserted > 0"
						class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
					>
						<Plus :size="10" />
						{{
							t("visualizers.table.insertedCount", {
								count: diffCounts.inserted,
							})
						}}
					</span>
					<span
						v-if="diffCounts.updated > 0"
						class="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"
					>
						{{
							t("visualizers.table.updatedCount", {
								count: diffCounts.updated,
							})
						}}
					</span>
					<span
						v-if="diffCounts.deleted > 0"
						class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
					>
						<Minus :size="10" />
						{{
							t("visualizers.table.deletedCount", {
								count: diffCounts.deleted,
							})
						}}
					</span>
				</div>

				<!-- Contatore Tuple -->
				<span
					v-else
					class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
				>
					{{ sourceData.length }}
					{{
						sourceData.length === 1
							? t("common.row")
							: t("common.rows")
					}}
				</span>
			</div>

			<!-- Corpo Tabella -->
			<div v-if="sourceColumns.length > 0" class="overflow-x-auto">
				<table
					class="w-full text-left border-collapse font-mono text-xs"
				>
					<thead>
						<tr
							class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/80"
						>
							<th
								v-if="isDmlMode"
								class="px-3 py-2 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-semibold"
							>
								{{ t("visualizers.table.statusMvcc") }}
							</th>
							<th
								v-for="col in sourceColumns"
								:key="col"
								class="px-3 py-2 text-[10px] uppercase tracking-wider font-semibold transition-colors"
								:class="
									isColumnSelected(col)
										? 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
										: 'text-gray-500 dark:text-gray-400'
								"
							>
								{{ col }}
							</th>
						</tr>
					</thead>

					<!-- TBODY MODALITÀ DML DIFF -->
					<tbody
						v-if="isDmlMode"
						class="divide-y divide-gray-100 dark:divide-gray-800/70"
					>
						<tr
							v-for="diff in dmlDiffs"
							:key="diff.status + diff.ctid"
							class="transition-colors"
							:class="getDiffRowClass(diff.status)"
						>
							<td class="px-3 py-2.5 whitespace-nowrap">
								<div class="flex flex-col gap-0.5">
									<span
										v-if="diff.status === 'inserted'"
										class="inline-flex w-fit items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-200/80 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200"
									>
										{{ t("common.insertedTag") }}
									</span>
									<span
										v-else-if="diff.status === 'updated'"
										class="inline-flex w-fit items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200"
									>
										{{ t("common.updatedTag") }}
									</span>
									<span
										v-else-if="diff.status === 'deleted'"
										class="inline-flex w-fit items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-200/80 dark:bg-red-900/80 text-red-800 dark:text-red-200 no-underline"
									>
										{{ t("common.deletedTag") }}
									</span>
									<span
										v-else
										class="text-[10px] text-gray-400 dark:text-gray-600"
									>
										{{ t("common.unchanged") }}
									</span>

									<span
										v-if="
											diff.status === 'updated' &&
											diff.previousCtid
										"
										:title="
											t(
												'visualizers.table.mvccCtidTooltip',
											)
										"
										class="text-[9px] text-amber-700/80 dark:text-amber-400/80"
									>
										ctid {{ diff.previousCtid }} →
										{{ diff.ctid }}
									</span>
									<span
										v-else-if="diff.status === 'inserted'"
										class="text-[9px] text-emerald-700/80 dark:text-emerald-400/80"
									>
										ctid {{ diff.ctid }}
									</span>
								</div>
							</td>

							<td
								v-for="col in sourceColumns"
								:key="col"
								class="px-3 py-2.5 whitespace-nowrap"
							>
								<template
									v-if="
										diff.status === 'updated' &&
										diff.changedColumns[col]
									"
								>
									<div
										class="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700/70"
									>
										<span
											class="line-through text-amber-700/70 dark:text-amber-300/60"
										>
											{{
												formatValue(
													diff.changedColumns[col]
														?.before,
												)
											}}
										</span>
										<ArrowRight
											:size="11"
											class="text-amber-600 dark:text-amber-400 shrink-0"
										/>
										<span
											class="font-bold text-amber-950 dark:text-amber-100"
										>
											{{
												formatValue(
													diff.changedColumns[col]
														?.after,
												)
											}}
										</span>
									</div>
								</template>
								<span
									v-else
									:class="
										isNullValue(diff.row[col])
											? 'italic text-gray-400 dark:text-gray-600'
											: ''
									"
								>
									{{ formatValue(diff.row[col]) }}
								</span>
							</td>
						</tr>
					</tbody>

					<!-- TBODY MODALITÀ SELECT / DDL -->
					<tbody
						v-else
						class="divide-y divide-gray-100 dark:divide-gray-800/70"
					>
						<tr
							v-for="(row, rowIdx) in sourceData"
							:key="row._ctid || rowIdx"
							class="transition-all duration-200"
							:class="
								isRowMatched(row)
									? 'bg-gray-50/70 dark:bg-gray-800/30 text-gray-900 dark:text-gray-100'
									: 'text-gray-400 dark:text-gray-600 opacity-35'
							"
						>
							<td
								v-for="col in sourceColumns"
								:key="col"
								class="px-3 py-2.5 whitespace-nowrap transition-colors"
								:class="
									isRowMatched(row) && isColumnSelected(col)
										? 'bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-200 font-semibold'
										: ''
								"
							>
								<span
									:class="
										isNullValue(row[col])
											? 'italic opacity-60'
											: ''
									"
								>
									{{ formatValue(row[col]) }}
								</span>
							</td>
						</tr>
					</tbody>
				</table>
			</div>

			<div
				v-else
				class="p-6 text-center text-xs text-gray-400 dark:text-gray-500"
			>
				{{ t("visualizers.table.emptyPrefix") }}
				<code class="font-mono font-semibold">{{ tableName }}</code>
				{{ t("visualizers.table.emptyMid") }}
				<code class="font-mono">INSERT INTO</code>
				{{ t("visualizers.table.emptySuffix") }}
			</div>
		</div>

		<!-- PANNELLO INFERIORE: STATO DDL / PROIEZIONE SELECT / RETURNING -->
		<template v-if="isDdlMode">
			<div
				class="w-full max-w-2xl rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5"
			>
				<CheckCircle2
					:size="15"
					class="shrink-0 text-emerald-600 dark:text-emerald-400"
				/>
				<span>
					{{ t("visualizers.table.ddlUpdatedPrefix") }}
					<code class="font-mono font-bold uppercase">{{
						statementType
					}}</code
					>. {{ t("visualizers.table.ddlUpdatedMid") }}
					<strong>{{ t("lab.tabs.schema") }}</strong>
					{{ t("visualizers.table.ddlUpdatedSuffix") }}
					<code class="font-mono">INSERT</code> /
					<code class="font-mono">SELECT</code>.
				</span>
			</div>
		</template>

		<template v-else>
			<ArrowDown :size="20" class="text-emerald-500 shrink-0" />

			<div
				v-if="!isDmlMode || hasReturning"
				class="w-full max-w-2xl rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden transition-colors duration-300"
			>
				<div
					class="px-4 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
				>
					<div
						class="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
					>
						<Sparkles
							v-if="hasReturning"
							:size="14"
							class="text-emerald-500"
						/>
						<Table v-else :size="14" class="text-emerald-500" />
						<span>
							{{
								hasReturning
									? t("visualizers.table.resultReturning")
									: t("visualizers.table.resultProjection")
							}}
						</span>
					</div>
					<span
						class="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400"
					>
						{{ resultData.length }}
						{{
							resultData.length === 1
								? t("visualizers.table.rowReturned")
								: t("visualizers.table.rowsReturned")
						}}
					</span>
				</div>

				<div
					v-if="resultData.length > 0 && resultColumns.length > 0"
					class="overflow-x-auto"
				>
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-emerald-50/70 dark:bg-emerald-950/30"
							>
								<th
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-2 text-[10px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-300"
								>
									{{ col }}
								</th>
							</tr>
						</thead>
						<tbody
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr v-for="(row, idx) in resultData" :key="idx">
								<td
									v-for="col in resultColumns"
									:key="col"
									class="px-3 py-2.5 whitespace-nowrap text-gray-800 dark:text-gray-100"
								>
									<span
										:class="
											isNullValue(row[col])
												? 'italic text-gray-400 dark:text-gray-600'
												: ''
										"
									>
										{{ formatValue(row[col]) }}
									</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>

				<div
					v-else
					class="p-6 text-center text-xs text-gray-400 dark:text-gray-500"
				>
					{{ t("visualizers.table.noResult") }}
				</div>
			</div>

			<!-- CARD RIEPILOGO DML SENZA RETURNING -->
			<div
				v-else
				class="w-full max-w-2xl rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3.5 text-xs text-gray-600 dark:text-gray-400 flex items-center justify-between gap-3"
			>
				<span>
					{{ t("visualizers.table.commandLabel") }}
					<code
						class="font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400"
						>{{ statementType }}</code
					>
					{{ t("visualizers.table.executedSuccess") }}
					<template v-if="affectedRows !== null">
						({{ affectedRows }}
						{{
							affectedRows === 1
								? t("visualizers.table.rowAffected")
								: t("visualizers.table.rowsAffected")
						}}) </template
					>.
				</span>
				<span
					class="shrink-0 font-mono text-[11px] text-gray-400 dark:text-gray-500"
				>
					{{ t("visualizers.table.returningTipPrefix") }}
					<strong class="text-emerald-600 dark:text-emerald-400"
						>RETURNING *</strong
					>
				</span>
			</div>
		</template>

		<!-- Slot Messaggi / Errori -->
		<div class="w-full max-w-2xl text-center">
			<slot name="hint" />
		</div>
	</div>
</template>
