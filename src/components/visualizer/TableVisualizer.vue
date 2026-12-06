<script setup lang="ts">
import { Database, ArrowDown, Table2 } from "lucide-vue-next";
import { computed } from "vue";

const props = defineProps<{
	tableName: string;
	sourceData: any[];
	resultData: any[];
	matchedCtids: Set<string>;
	selectedColumns?: string[];
	isSelectAll?: boolean;
}>();

// Escludiamo la colonna di sistema _ctid dalle colonne visibili della tabella sorgente
const sourceColumns = computed(() => {
	if (!props.sourceData || props.sourceData.length === 0) return [];
	return Object.keys(props.sourceData[0]).filter((col) => col !== "_ctid");
});

// Colonne della tabella risultato (escludendo eventuali _ctid)
const resultColumns = computed(() => {
	if (!props.resultData || props.resultData.length === 0) return [];
	return Object.keys(props.resultData[0]).filter((col) => col !== "_ctid");
});

// Colonne da evidenziare nella tabella sorgente (usa l'AST come fonte primaria, fallback sui risultati)
const activeColumns = computed(() => {
	if (props.isSelectAll) return sourceColumns.value;
	if (props.selectedColumns && props.selectedColumns.length > 0) {
		return props.selectedColumns.map((c) => c.toLowerCase());
	}
	return resultColumns.value.map((c) => c.toLowerCase());
});

const isColumnSelected = (colName: string) => {
	return activeColumns.value.includes(colName.toLowerCase());
};

// Semantica pura: la riga è illuminata se e solo se il suo indirizzo fisico ctid è nel Set di PostgreSQL
const isRowHighlighted = (sourceRow: any) => {
	if (!props.matchedCtids || props.matchedCtids.size === 0) return false;
	return props.matchedCtids.has(sourceRow._ctid);
};

const getGridStyle = (colsCount: number) => ({
	display: "grid",
	gridTemplateColumns: `repeat(${Math.max(colsCount, 1)}, minmax(0, 1fr))`,
	gap: "1rem",
});
</script>

<template>
	<div class="flex flex-col h-full w-full overflow-y-auto">
		<div
			class="h-10 px-4 border-b flex items-center shrink-0 transition-colors duration-300 bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
		>
			<span
				class="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
			>
				Visualizzatore Esecuzione
			</span>
		</div>

		<div class="flex-1 p-6 flex flex-col items-center gap-6">
			<!-- TABELLA 1: SORGENTE -->
			<div
				class="w-full max-w-lg border rounded-lg shadow-md overflow-hidden transition-colors duration-300 bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-700"
			>
				<div
					class="px-4 py-2 border-b flex items-center justify-between transition-colors duration-300 bg-gray-50 dark:bg-gray-800/80 border-gray-200 dark:border-gray-700"
				>
					<div class="flex items-center gap-2">
						<Database :size="14" class="text-gray-400" />
						<span
							class="text-xs font-mono text-gray-600 dark:text-gray-300"
						>
							Tabella Origine: {{ tableName }}
						</span>
					</div>
					<span
						class="text-[10px] font-mono text-gray-400 dark:text-gray-500"
					>
						{{ sourceData?.length || 0 }} tuple
					</span>
				</div>

				<div class="p-3 space-y-1.5">
					<!-- Intestazione Colonne Sorgente -->
					<div
						v-if="sourceColumns.length > 0"
						:style="getGridStyle(sourceColumns.length)"
						class="px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-gray-100 dark:bg-gray-800/80"
					>
						<span
							v-for="col in sourceColumns"
							:key="col"
							class="truncate px-2 py-0.5 rounded transition-all duration-300"
							:class="
								isColumnSelected(col)
									? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700'
									: 'text-gray-400 dark:text-gray-500 opacity-30'
							"
						>
							{{ col }}
						</span>
					</div>

					<!-- Righe Dati Sorgente (chiave fisica _ctid) -->
					<div
						v-for="row in sourceData"
						:key="row._ctid"
						:style="getGridStyle(sourceColumns.length)"
						class="px-3 py-1.5 rounded-md text-sm font-mono transition-all duration-300 border"
						:class="
							isRowHighlighted(row)
								? 'bg-emerald-50/20 dark:bg-emerald-900/10 border-emerald-200/40 dark:border-emerald-800/40'
								: 'bg-gray-50/30 dark:bg-gray-900/20 border-transparent opacity-30 grayscale'
						"
					>
						<span
							v-for="col in sourceColumns"
							:key="`${row._ctid}-${col}`"
							class="truncate px-2 py-1 rounded transition-all duration-300"
							:class="
								isColumnSelected(col) && isRowHighlighted(row)
									? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-medium border border-emerald-200 dark:border-emerald-700/50 shadow-sm'
									: 'text-gray-400 dark:text-gray-500 border border-transparent'
							"
						>
							{{ row[col] }}
						</span>
					</div>
				</div>
			</div>

			<!-- FRECCIA DI FLUSSO -->
			<div
				class="flex flex-col items-center text-emerald-500 dark:text-emerald-400 animate-pulse"
			>
				<ArrowDown :size="28" stroke-width="2.5" />
			</div>

			<!-- TABELLA 2: RISULTATO -->
			<div
				class="w-full max-w-lg border rounded-lg shadow-xl overflow-hidden transition-colors duration-300 bg-emerald-50/50 dark:bg-gray-950 border-emerald-200 dark:border-emerald-900/50"
			>
				<div
					class="px-4 py-2 border-b flex items-center justify-between transition-colors duration-300 bg-emerald-100/50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-900/50"
				>
					<div class="flex items-center gap-2">
						<Table2
							:size="14"
							class="text-emerald-600 dark:text-emerald-500"
						/>
						<span
							class="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400"
						>
							Set di Risultati (Proiezione)
						</span>
					</div>
					<span
						class="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 bg-emerald-200 dark:bg-emerald-800/50 px-2 py-0.5 rounded-full"
					>
						{{ resultData?.length || 0 }} righe estrapolate
					</span>
				</div>

				<div
					class="p-3 space-y-1.5 min-h-[60px] flex flex-col justify-center"
				>
					<div
						v-if="!resultData || resultData.length === 0"
						class="text-center text-xs text-gray-400 py-4"
					>
						La query non ha prodotto alcun risultato.
					</div>
					<div v-else class="w-full">
						<div
							v-if="resultColumns.length > 0"
							:style="getGridStyle(resultColumns.length)"
							class="px-3 py-1.5 mb-2 rounded-md text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 bg-emerald-200/50 dark:bg-emerald-900/60"
						>
							<span
								v-for="col in resultColumns"
								:key="'res-col-' + col"
								class="truncate px-2"
							>
								{{ col }}
							</span>
						</div>

						<div
							v-for="(row, index) in resultData"
							:key="'res-row-' + index"
							:style="getGridStyle(resultColumns.length)"
							class="px-3 py-1.5 mb-1.5 rounded-md text-sm font-mono border bg-white dark:bg-gray-900 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-100 shadow-sm hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors"
						>
							<span
								v-for="col in resultColumns"
								:key="'res-val-' + col"
								class="truncate px-2"
							>
								{{ row[col] }}
							</span>
						</div>
					</div>
				</div>
			</div>

			<!-- Messaggi ed errori -->
			<div class="mt-2 text-center w-full max-w-lg">
				<slot name="hint"></slot>
			</div>
		</div>
	</div>
</template>
