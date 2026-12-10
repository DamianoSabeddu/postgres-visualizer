<script setup lang="ts">
import { computed } from "vue";
import {
	ArrowLeft,
	ArrowRight,
	ArrowDown,
	RotateCcw,
	Key,
	Table,
	Database,
	ShieldCheck,
	ShieldAlert,
	Trash2,
	Terminal,
	Sparkles,
} from "lucide-vue-next";
import type { WhiteboardFrame, FlowRow, SkeletonCol } from "../../data/lessons";

const props = defineProps<{
	frames: WhiteboardFrame[];
	frameIndex: number;
}>();

const emit = defineEmits<{
	(e: "update:frameIndex", index: number): void;
}>();

const currentFrame = computed<WhiteboardFrame | undefined>(
	() => props.frames[props.frameIndex] ?? props.frames[0],
);

const isFirst = computed(() => props.frameIndex <= 0);
const isLast = computed(() => props.frameIndex >= props.frames.length - 1);

const goPrev = () => {
	if (!isFirst.value) emit("update:frameIndex", props.frameIndex - 1);
};

const goNext = () => {
	if (!isLast.value) emit("update:frameIndex", props.frameIndex + 1);
};

const replay = () => {
	emit("update:frameIndex", 0);
};

const getSkeletonCardClass = (status: SkeletonCol["status"]) => {
	switch (status) {
		case "added":
			return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-600";
		case "dropped":
			return "bg-red-50 dark:bg-red-950/40 border-red-400 dark:border-red-700 opacity-75 line-through";
		case "modified":
			return "bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-600";
		default:
			return "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700";
	}
};

const getFlowRowClass = (status: FlowRow["status"]) => {
	switch (status) {
		case "matched":
			return "bg-emerald-50/70 dark:bg-emerald-950/35 text-gray-900 dark:text-gray-100";
		case "inserted":
			return "bg-emerald-50/90 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100";
		case "updated":
			return "bg-amber-50/90 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100";
		case "deleted":
			return "bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-75 line-through";
		case "dimmed":
			return "text-gray-400 dark:text-gray-600 opacity-35";
		default:
			return "text-gray-800 dark:text-gray-200";
	}
};
</script>

<template>
	<div
		v-if="currentFrame"
		class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950 overflow-hidden transition-colors duration-300"
	>
		<!-- Header Lavagna -->
		<div
			class="px-4 py-2.5 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 flex items-center justify-between gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
			>
				{{ currentFrame.badge }}
			</span>
			<span
				class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
			>
				Passaggio {{ frameIndex + 1 }} di {{ frames.length }}
			</span>
		</div>

		<!-- Area Lavagna Puntinata -->
		<div
			class="p-5 space-y-4 min-h-[220px] flex flex-col justify-between bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
		>
			<Transition name="wb-fade" mode="out-in">
				<div :key="frameIndex" class="space-y-4">
					<!-- Comando SQL reale dello step (se presente) -->
					<div
						v-if="currentFrame.commandSql"
						class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-900 dark:bg-black/80 px-3.5 py-2.5 flex items-start gap-2.5 shadow-xs"
					>
						<Terminal
							:size="14"
							class="text-emerald-400 shrink-0 mt-0.5"
						/>
						<code
							class="font-mono text-xs text-emerald-300 leading-relaxed break-words"
						>
							{{ currentFrame.commandSql }}
						</code>
					</div>

					<!-- SCENA 1: DATABASE VUOTO / TABELLA ELIMINATA -->
					<div
						v-if="currentFrame.scene.kind === 'empty-db'"
						class="rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center gap-2 bg-white/80 dark:bg-gray-900/80"
						:class="
							currentFrame.scene.droppedTableName
								? 'border-red-300 dark:border-red-800/70'
								: 'border-gray-300 dark:border-gray-700'
						"
					>
						<component
							:is="
								currentFrame.scene.droppedTableName
									? Trash2
									: Database
							"
							:size="24"
							:class="
								currentFrame.scene.droppedTableName
									? 'text-red-500'
									: 'text-gray-400 dark:text-gray-500'
							"
						/>
						<p
							class="font-mono text-xs font-bold text-gray-700 dark:text-gray-200"
						>
							Schema: {{ currentFrame.scene.schemaName }}
						</p>
						<p
							class="text-xs text-gray-500 dark:text-gray-400 max-w-md"
						>
							{{ currentFrame.scene.message }}
						</p>
					</div>

					<!-- SCENA 2: SCHELETRO COLONNE (DDL) -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'schema-skeleton'
						"
						class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
					>
						<div
							class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
						>
							<span
								class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
							>
								<Table :size="13" class="text-emerald-500" />
								public.{{ currentFrame.scene.tableName }}
							</span>
							<span
								class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
							>
								{{
									currentFrame.scene.columns.filter(
										(c) => c.status !== "dropped",
									).length
								}}
								colonne attive
							</span>
						</div>

						<div class="p-3.5 overflow-x-auto">
							<div class="flex items-stretch gap-2 min-w-max">
								<div
									v-for="col in currentFrame.scene.columns"
									:key="col.name"
									class="min-w-[118px] flex-1 rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-all"
									:class="getSkeletonCardClass(col.status)"
								>
									<div class="space-y-1">
										<div
											class="flex items-center justify-between gap-1.5"
										>
											<span
												class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 inline-flex items-center gap-1"
											>
												<Key
													v-if="col.isPk"
													:size="11"
													class="text-amber-500 shrink-0"
												/>
												<span>{{ col.name }}</span>
											</span>
											<span
												v-if="col.status === 'added'"
												class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
											>
												+ NUOVA
											</span>
											<span
												v-else-if="
													col.status === 'dropped'
												"
												class="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
											>
												- RIMOSSA
											</span>
										</div>
										<div
											class="font-mono text-[10px] text-sky-600 dark:text-sky-400"
										>
											{{ col.type }}
										</div>
									</div>
									<div
										class="pt-1.5 border-t border-dashed border-gray-200 dark:border-gray-700 font-mono text-[10px] text-gray-400 dark:text-gray-500"
									>
										{{ col.placeholder || "valore…" }}
									</div>
								</div>
							</div>
						</div>
					</div>

					<!-- SCENA 3: FLUSSO TABELLA (SELECT / FILTER / DML DIFF) -->
					<div
						v-else-if="currentFrame.scene.kind === 'table-flow'"
						class="space-y-3"
					>
						<div
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
						>
							<div
								class="px-3.5 py-2 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between"
							>
								<span
									class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-gray-800 dark:text-gray-100"
								>
									<Table
										:size="13"
										class="text-emerald-500"
									/>
									{{ currentFrame.scene.tableName }}
								</span>
								<span
									class="font-mono text-[10px] text-gray-500 dark:text-gray-400"
								>
									{{ currentFrame.scene.rows.length }} righe
								</span>
							</div>

							<div class="overflow-x-auto">
								<table
									class="w-full text-left border-collapse font-mono text-xs"
								>
									<thead>
										<tr
											class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900"
										>
											<th
												v-if="
													currentFrame.scene.rows.some(
														(r) =>
															r.ctid ||
															r.status ===
																'inserted' ||
															r.status ===
																'updated' ||
															r.status ===
																'deleted',
													)
												"
												class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-semibold"
											>
												Info
											</th>
											<th
												v-for="col in currentFrame.scene
													.columns"
												:key="col.key"
												class="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold"
												:class="
													col.highlight ===
														'selected' ||
													col.highlight === 'added'
														? 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
														: col.highlight ===
															  'dimmed'
															? 'text-gray-300 dark:text-gray-600'
															: 'text-gray-500 dark:text-gray-400'
												"
											>
												{{ col.label }}
												<span
													v-if="
														col.highlight ===
														'added'
													"
													class="ml-1 text-[9px]"
													>+</span
												>
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<tr
											v-for="row in currentFrame.scene
												.rows"
											:key="row.id"
											:class="getFlowRowClass(row.status)"
										>
											<td
												v-if="
													currentFrame.scene.rows.some(
														(r) =>
															r.ctid ||
															r.status ===
																'inserted' ||
															r.status ===
																'updated' ||
															r.status ===
																'deleted',
													)
												"
												class="px-3 py-2 whitespace-nowrap text-[10px]"
											>
												<div
													class="flex flex-col gap-0.5"
												>
													<span
														v-if="
															row.status ===
															'inserted'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
													>
														+ INSERTED
													</span>
													<span
														v-else-if="
															row.status ===
															'updated'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
													>
														~ UPDATED
													</span>
													<span
														v-else-if="
															row.status ===
															'deleted'
														"
														class="w-fit px-1.5 py-0.5 rounded font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
													>
														- DELETED
													</span>
													<span
														v-if="
															row.prevCtid &&
															row.ctid
														"
														class="text-[9px] text-amber-600 dark:text-amber-400"
													>
														ctid
														{{ row.prevCtid }} →
														{{ row.ctid }}
													</span>
													<span
														v-else-if="row.ctid"
														class="text-[9px] text-gray-400 dark:text-gray-500"
													>
														ctid {{ row.ctid }}
													</span>
												</div>
											</td>

											<td
												v-for="col in currentFrame.scene
													.columns"
												:key="col.key"
												class="px-3 py-2 whitespace-nowrap"
												:class="
													(row.status === 'matched' &&
														col.highlight ===
															'selected') ||
													col.highlight === 'added'
														? 'bg-emerald-100/60 dark:bg-emerald-900/30 font-semibold text-emerald-900 dark:text-emerald-200'
														: col.highlight ===
															  'dimmed'
															? 'opacity-40'
															: ''
												"
											>
												<template
													v-if="
														row.changedCells &&
														row.changedCells[
															col.key
														]
													"
												>
													<span
														class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60"
													>
														<span
															class="line-through opacity-70"
															>{{
																row
																	.changedCells[
																	col.key
																]?.before
															}}</span
														>
														<ArrowRight
															:size="10"
														/>
														<span
															class="font-bold"
															>{{
																row
																	.changedCells[
																	col.key
																]?.after
															}}</span
														>
													</span>
												</template>
												<span
													v-else
													:class="
														row.cells[col.key] ===
														'NULL'
															? 'italic text-gray-400 dark:text-gray-500'
															: ''
													"
												>
													{{ row.cells[col.key] }}
												</span>
											</td>
										</tr>
									</tbody>
								</table>
							</div>
						</div>

						<!-- Nota informativa opzionale -->
						<p
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>

						<!-- Output Proiezione / RETURNING opzionale -->
						<template
							v-if="
								currentFrame.scene.outputColumns &&
								currentFrame.scene.outputRows
							"
						>
							<div class="flex justify-center">
								<ArrowDown
									:size="16"
									class="text-emerald-500"
								/>
							</div>
							<div
								class="rounded-xl border border-emerald-300/80 dark:border-emerald-800/70 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
							>
								<div
									class="px-3.5 py-2 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-800/60 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
								>
									<Sparkles :size="13" />
									<span>{{
										currentFrame.scene.outputTitle ||
										"Risultato"
									}}</span>
								</div>
								<div class="overflow-x-auto">
									<table
										class="w-full text-left border-collapse font-mono text-xs"
									>
										<thead>
											<tr
												class="border-b border-gray-200 dark:border-gray-800"
											>
												<th
													v-for="col in currentFrame
														.scene.outputColumns"
													:key="col"
													class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-semibold"
												>
													{{ col }}
												</th>
											</tr>
										</thead>
										<tbody
											class="divide-y divide-gray-100 dark:divide-gray-800/70"
										>
											<tr
												v-for="(r, idx) in currentFrame
													.scene.outputRows"
												:key="idx"
											>
												<td
													v-for="col in currentFrame
														.scene.outputColumns"
													:key="col"
													class="px-3 py-2 text-gray-800 dark:text-gray-100"
												>
													{{ r[col] }}
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</template>
					</div>

					<!-- SCENA 4: SCUDO VINCOLI (NOT NULL, UNIQUE, CHECK, DEFAULT) -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'constraint-gate'
						"
						class="space-y-3"
					>
						<!-- Riga in ingresso -->
						<div
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-3"
						>
							<p
								class="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500 mb-2"
							>
								Riga in ingresso
							</p>
							<div class="flex flex-wrap gap-2">
								<div
									v-for="item in currentFrame.scene
										.incomingValues"
									:key="item.col"
									class="px-2.5 py-1 rounded-lg border font-mono text-xs flex items-center gap-1.5"
									:class="
										item.highlight === 'error'
											? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 font-bold'
											: item.highlight === 'auto'
												? 'bg-sky-50 dark:bg-sky-950/50 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-semibold'
												: item.highlight === 'ok'
													? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
													: 'bg-gray-50 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
									"
								>
									<span class="text-[10px] opacity-70"
										>{{ item.col }}:</span
									>
									<span>{{ item.val }}</span>
								</div>
							</div>
						</div>

						<!-- Scudo di controllo PostgreSQL -->
						<div class="flex justify-center">
							<ArrowDown
								:size="15"
								:class="
									currentFrame.scene.verdict === 'pass'
										? 'text-emerald-500'
										: 'text-red-500'
								"
							/>
						</div>

						<div
							class="rounded-xl border px-4 py-3 flex items-start gap-3"
							:class="
								currentFrame.scene.verdict === 'pass'
									? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
									: 'bg-red-50/90 dark:bg-red-950/45 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200'
							"
						>
							<component
								:is="
									currentFrame.scene.verdict === 'pass'
										? ShieldCheck
										: ShieldAlert
								"
								:size="18"
								class="shrink-0 mt-0.5"
								:class="
									currentFrame.scene.verdict === 'pass'
										? 'text-emerald-600 dark:text-emerald-400'
										: 'text-red-600 dark:text-red-400'
								"
							/>
							<div class="space-y-0.5 text-xs">
								<div
									class="flex items-center gap-2 flex-wrap font-mono font-bold"
								>
									<span>{{
										currentFrame.scene.ruleLabel
									}}</span>
									<span
										class="px-1.5 py-0.5 rounded text-[10px]"
										:class="
											currentFrame.scene.verdict ===
											'pass'
												? 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
												: 'bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200'
										"
									>
										{{
											currentFrame.scene.verdict ===
											"pass"
												? "APPROVATO"
												: `BLOCCATO · SQLSTATE ${currentFrame.scene.sqlState || ""}`
										}}
									</span>
								</div>
								<p class="text-xs opacity-90">
									{{ currentFrame.scene.reason }}
								</p>
							</div>
						</div>

						<!-- Stato Tabella risultante -->
						<div
							class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 overflow-hidden"
						>
							<div
								class="px-3.5 py-1.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between text-[11px] font-mono"
							>
								<span
									class="font-bold text-gray-700 dark:text-gray-200"
								>
									Tabella {{ currentFrame.scene.tableName }}
								</span>
								<span class="text-gray-400 dark:text-gray-500">
									{{ currentFrame.scene.existingRows.length }}
									{{
										currentFrame.scene.existingRows
											.length === 1
											? "riga"
											: "righe"
									}}
								</span>
							</div>

							<div
								v-if="
									currentFrame.scene.existingRows.length > 0
								"
								class="overflow-x-auto"
							>
								<table
									class="w-full text-left border-collapse font-mono text-xs"
								>
									<thead>
										<tr
											class="border-b border-gray-200 dark:border-gray-800"
										>
											<th
												v-for="col in currentFrame.scene
													.existingColumns"
												:key="col"
												class="px-3 py-1.5 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold"
											>
												{{ col }}
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<tr
											v-for="(r, idx) in currentFrame
												.scene.existingRows"
											:key="idx"
											:class="
												r.highlight === 'inserted'
													? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold'
													: r.highlight === 'conflict'
														? 'bg-red-50/80 dark:bg-red-950/40 text-red-800 dark:text-red-200'
														: 'text-gray-700 dark:text-gray-300'
											"
										>
											<td
												v-for="col in currentFrame.scene
													.existingColumns"
												:key="col"
												class="px-3 py-2 whitespace-nowrap"
											>
												{{ r.cells[col] }}
											</td>
										</tr>
									</tbody>
								</table>
							</div>
							<div
								v-else
								class="px-4 py-3 text-center font-mono text-[11px] text-gray-400 dark:text-gray-500"
							>
								Tabella ancora vuota (0 righe salvate).
							</div>
						</div>
					</div>
				</div>
			</Transition>

			<!-- Didascalia pulita -->
			<p
				class="text-xs text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200/80 dark:border-gray-800/80"
			>
				{{ currentFrame.caption }}
			</p>
		</div>

		<!-- Controlli Lavagna: Indietro / Pallini / Avanti -->
		<div
			class="px-4 py-2.5 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2"
		>
			<button
				@click="goPrev"
				:disabled="isFirst"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
			>
				<ArrowLeft :size="13" />
				<span>Indietro</span>
			</button>

			<!-- Pallini cliccabili -->
			<div class="flex items-center gap-1.5">
				<button
					v-for="(_, idx) in frames"
					:key="idx"
					@click="emit('update:frameIndex', idx)"
					:title="`Vai allo step ${idx + 1}`"
					class="h-2 rounded-full transition-all cursor-pointer"
					:class="
						idx === frameIndex
							? 'w-6 bg-emerald-500'
							: 'w-2 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-500'
					"
				/>
			</div>

			<button
				v-if="!isLast"
				@click="goNext"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
			>
				<span>Avanti</span>
				<ArrowRight :size="13" />
			</button>

			<button
				v-else
				@click="replay"
				class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
			>
				<RotateCcw :size="13" />
				<span>Rivedi</span>
			</button>
		</div>
	</div>
</template>

<style scoped>
.wb-fade-enter-active,
.wb-fade-leave-active {
	transition:
		opacity 0.18s ease,
		transform 0.18s ease;
}
.wb-fade-enter-from {
	opacity: 0;
	transform: translateY(4px);
}
.wb-fade-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}
</style>
