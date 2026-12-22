<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
	Table,
	Key,
	Link2,
	ArrowRight,
	ShieldAlert,
	GitBranch,
	Plus,
	Minus,
	Sparkles,
	X,
	MousePointerClick,
} from "lucide-vue-next";
import type {
	ForeignKeyAction,
	ForeignKeyRelation,
	TableSchema,
	TableSnapshot,
} from "../../services/db";
import type { DbErrorInfo, RowDiff } from "../../store/useDbStore";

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

// --- STATO INTERATTIVO CROSS-HIGHLIGHT PK ↔ FK ---
interface ParentSelection {
	tableName: string;
	pkCol: string;
	value: string;
}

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
			const stillExists = (
				props.tablesData[sel.tableName]?.rows ?? []
			).some(
				(r) =>
					r[sel.pkCol] !== null &&
					r[sel.pkCol] !== undefined &&
					String(r[sel.pkCol]) === sel.value,
			);
			if (!stillExists) {
				pinnedParent.value = null;
			}
		}
		if (
			pinnedFkName.value &&
			!props.foreignKeys.some(
				(fk) => fk.constraintName === pinnedFkName.value,
			)
		) {
			pinnedFkName.value = null;
		}
	},
	{ deep: true },
);

const isFkError = computed(
	() =>
		props.lastError?.code === "23503" ||
		props.lastError?.code === "23001" ||
		props.lastError?.violatedConstraintType === "FOREIGN KEY",
);

const blockedRelation = computed<ForeignKeyRelation | null>(() => {
	if (!isFkError.value || !props.lastError) return null;
	if (props.lastError.constraint) {
		const exact = props.foreignKeys.find(
			(fk) => fk.constraintName === props.lastError?.constraint,
		);
		if (exact) return exact;
	}
	const combined = `${props.lastError.message} ${props.lastError.detail ?? ""}`;
	return (
		props.foreignKeys.find((fk) => combined.includes(fk.constraintName)) ??
		null
	);
});

const formatColumns = (cols: string[]): string => {
	if (cols.length <= 1) return cols[0] ?? "";
	return `(${cols.join(", ")})`;
};

const formatRelationSignature = (fk: ForeignKeyRelation): string => {
	return `${fk.sourceTable}.${formatColumns(fk.sourceColumns)} ──▶ ${fk.targetTable}.${formatColumns(fk.targetColumns)}`;
};

const getOnDeleteBadgeClass = (action: ForeignKeyAction): string => {
	switch (action) {
		case "RESTRICT":
		case "NO ACTION":
			return "bg-amber-100 dark:bg-amber-950/75 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/70";
		case "CASCADE":
			return "bg-rose-100 dark:bg-rose-950/75 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700/70";
		case "SET NULL":
			return "bg-sky-100 dark:bg-sky-950/75 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700/70";
		case "SET DEFAULT":
			return "bg-emerald-100 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/70";
	}
};

const isRelationTriggered = (fk: ForeignKeyRelation): boolean => {
	const parentDiffs = props.tablesDmlDiffs[fk.targetTable];
	const childDiffs = props.tablesDmlDiffs[fk.sourceTable];
	if (!parentDiffs || !childDiffs) return false;
	const parentChanged = parentDiffs.some(
		(d) => d.status === "deleted" || d.status === "updated",
	);
	const childChanged = childDiffs.some(
		(d) => d.status === "deleted" || d.status === "updated",
	);
	return parentChanged && childChanged;
};

const isRelationBlocked = (fk: ForeignKeyRelation): boolean => {
	return blockedRelation.value?.constraintName === fk.constraintName;
};

// --- CLASSIFICAZIONE RUOLI TABELLE (PADRE / FIGLIA / PONTE M:N) ---
const allTableNames = computed<string[]>(() =>
	Array.from(
		new Set([
			...Object.keys(props.tablesData),
			...Object.keys(props.tablesSchemas),
		]),
	),
);

const outgoingCountByTable = computed<Map<string, number>>(() => {
	const map = new Map<string, number>();
	for (const fk of props.foreignKeys) {
		map.set(fk.sourceTable, (map.get(fk.sourceTable) ?? 0) + 1);
	}
	return map;
});

const targetTableSet = computed<Set<string>>(
	() => new Set(props.foreignKeys.map((fk) => fk.targetTable)),
);

const isJunctionTable = (tableName: string): boolean => {
	const outCount = outgoingCountByTable.value.get(tableName) ?? 0;
	return outCount >= 2 && !targetTableSet.value.has(tableName);
};

const isParentTable = (tableName: string): boolean =>
	targetTableSet.value.has(tableName);

const getTableRoleTier = (tableName: string): number => {
	const isTarget = targetTableSet.value.has(tableName);
	const outCount = outgoingCountByTable.value.get(tableName) ?? 0;
	if (isTarget && outCount === 0) return 0; // Padre puro
	if (isTarget && outCount > 0) return 1; // Intermedia (Padre & Figlia)
	if (outCount === 1) return 2; // Figlia 1:N
	if (outCount >= 2) return 3; // Tabella Ponte M:N
	return 4; // Standalone
};

// Ordine didattico per lo stack verticale: Padri -> Figlie -> Ponte M:N -> Standalone
const orderedTables = computed<string[]>(() => {
	return [...allTableNames.value].sort((a, b) => {
		const tierDiff = getTableRoleTier(a) - getTableRoleTier(b);
		if (tierDiff !== 0) return tierDiff;
		return a.localeCompare(b);
	});
});

// Colonne per la Mappa ER SVG (2 colonne se non ci sono tabelle ponte, 3 colonne con Ponte M:N)
const erColumns = computed(() => {
	const left: string[] = [];
	const middle: string[] = [];
	const right: string[] = [];

	const hasJunction = allTableNames.value.some((t) => isJunctionTable(t));

	for (const tbl of orderedTables.value) {
		const isTarget = targetTableSet.value.has(tbl);
		const outCount = outgoingCountByTable.value.get(tbl) ?? 0;

		if (hasJunction) {
			if (isJunctionTable(tbl)) {
				right.push(tbl);
			} else if (isTarget && outCount === 0) {
				left.push(tbl);
			} else {
				middle.push(tbl);
			}
		} else {
			if (isTarget && outCount === 0) {
				left.push(tbl);
			} else if (outCount > 0) {
				right.push(tbl);
			} else if (left.length === 0) {
				left.push(tbl);
			} else {
				right.push(tbl);
			}
		}
	}

	return { hasJunction, left, middle, right };
});

const getTableRoleLabel = (tableName: string): string | null => {
	const isTarget = targetTableSet.value.has(tableName);
	const outCount = outgoingCountByTable.value.get(tableName) ?? 0;
	if (outCount >= 2 && !isTarget) return "Tabella Ponte (M:N)";
	if (isTarget && outCount === 0) return "Tabella Padre";
	if (outCount > 0 && isTarget) return "Padre & Figlia";
	if (outCount > 0) return "Tabella Figlia";
	return null;
};

const getOutgoingFks = (tableName: string): ForeignKeyRelation[] =>
	props.foreignKeys.filter((fk) => fk.sourceTable === tableName);

const getKeyColumnsForErNode = (tableName: string) => {
	const schema = props.tablesSchemas[tableName];
	if (!schema) return [];
	const keyCols = schema.columns.filter(
		(c) => c.isPrimaryKey || c.isForeignKey,
	);
	return keyCols.length > 0 ? keyCols : schema.columns.slice(0, 2);
};

// --- CALCOLO ARCHI SVG BEZIER LIVE (MAPPA ER) ---
type ErEdgeVisualState =
	| "normal"
	| "highlight"
	| "blocked"
	| "cascade"
	| "set-null"
	| "set-default";

interface ComputedErEdge {
	fk: ForeignKeyRelation;
	d: string;
	flowPath: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
	labelX: number;
	labelY: number;
	fkCardX: number;
	fkCardY: number;
	state: ErEdgeVisualState;
	dimmed: boolean;
	showParticle: boolean;
}

interface UniqueErPkPort {
	key: string;
	x: number;
	y: number;
	cardX: number;
	cardY: number;
	state: ErEdgeVisualState;
	dimmed: boolean;
}

const erContainerRef = ref<HTMLElement | null>(null);
const computedErEdges = ref<ComputedErEdge[]>([]);
const uniqueErPkPorts = ref<UniqueErPkPort[]>([]);
const prefersReducedMotion = ref(false);
let resizeObserver: ResizeObserver | null = null;
let rafId: number | null = null;
let reducedMotionQuery: MediaQueryList | null = null;

const updateReducedMotion = () => {
	prefersReducedMotion.value = Boolean(reducedMotionQuery?.matches);
};

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
	reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	updateReducedMotion();
	reducedMotionQuery.addEventListener?.("change", updateReducedMotion);
}

const evalCubicBezier = (
	x1: number,
	y1: number,
	cx1: number,
	cy1: number,
	cx2: number,
	cy2: number,
	x2: number,
	y2: number,
	t: number,
) => {
	const u = 1 - t;
	const tt = t * t;
	const uu = u * u;
	const uuu = uu * u;
	const ttt = tt * t;
	return {
		x: uuu * x1 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x2,
		y: uuu * y1 + 3 * uu * t * cy1 + 3 * u * tt * cy2 + ttt * y2,
	};
};

const isFkRelatedToParentSelection = (fk: ForeignKeyRelation): boolean => {
	const sel = activeParentSelection.value;
	if (!sel) return false;
	if (fk.targetTable !== sel.tableName) return false;
	if (!fk.targetColumns.includes(sel.pkCol)) return false;
	const colIdx = fk.targetColumns.indexOf(sel.pkCol);
	const childCol = fk.sourceColumns[colIdx] ?? fk.sourceColumns[0];
	if (!childCol) return false;
	const childRows = props.tablesData[fk.sourceTable]?.rows ?? [];
	return childRows.some(
		(r) => r[childCol] !== null && String(r[childCol]) === sel.value,
	);
};

const hasBlockedSpotlight = computed(() => Boolean(blockedRelation.value));

const hasPropagationSpotlight = computed(
	() =>
		!hasBlockedSpotlight.value &&
		props.foreignKeys.some((fk) => isRelationTriggered(fk)),
);

const hasInteractiveFocus = computed(() =>
	Boolean(
		activeFkSelection.value ||
			activeParentSelection.value ||
			hoveredTableNode.value,
	),
);

const getErEdgeVisualState = (fk: ForeignKeyRelation): ErEdgeVisualState => {
	if (isRelationBlocked(fk)) return "blocked";
	if (isRelationTriggered(fk)) {
		if (fk.onDelete === "CASCADE") return "cascade";
		if (fk.onDelete === "SET NULL") return "set-null";
		if (fk.onDelete === "SET DEFAULT") return "set-default";
	}
	if (
		activeFkSelection.value === fk.constraintName ||
		isFkRelatedToParentSelection(fk) ||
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
		return !isFkRelatedToParentSelection(fk);
	}
	if (hoveredTableNode.value) {
		return (
			hoveredTableNode.value !== fk.sourceTable &&
			hoveredTableNode.value !== fk.targetTable
		);
	}
	// Modalità Spotlight su errore FK (23001 / 23503)
	if (hasBlockedSpotlight.value) {
		return !isRelationBlocked(fk);
	}
	// Modalità Spotlight su propagazione DML attiva
	if (hasPropagationSpotlight.value) {
		return !isRelationTriggered(fk);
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
				return (
					fk.sourceTable !== tableName && fk.targetTable !== tableName
				);
			}
		}
		if (activeParentSelection.value) {
			if (activeParentSelection.value.tableName === tableName)
				return false;
			return !props.foreignKeys.some(
				(fk) =>
					fk.sourceTable === tableName &&
					isFkRelatedToParentSelection(fk),
			);
		}
		return false;
	}

	// Spotlight su errore FK: attenua i nodi non coinvolti nel blocco
	if (hasBlockedSpotlight.value && blockedRelation.value) {
		return (
			blockedRelation.value.sourceTable !== tableName &&
			blockedRelation.value.targetTable !== tableName
		);
	}

	// Spotlight su propagazione DML: attenua i nodi non modificati
	if (hasPropagationSpotlight.value) {
		return !getTableDiffCounts(tableName).hasAny;
	}

	return false;
};

const computeErPaths = () => {
	const container = erContainerRef.value;
	if (!container || props.foreignKeys.length === 0) {
		computedErEdges.value = [];
		uniqueErPkPorts.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedErEdges.value = [];
		uniqueErPkPorts.value = [];
		return;
	}

	// Distribuisci verticalmente gli arrivi multipli sullo stesso anchor PK (-5px, 0, +5px)
	const incomingByTarget = new Map<string, string[]>();
	for (const fk of props.foreignKeys) {
		const targetKey = `${fk.targetTable}:${fk.targetColumns[0] ?? ""}`;
		const list = incomingByTarget.get(targetKey) ?? [];
		list.push(fk.constraintName);
		incomingByTarget.set(targetKey, list);
	}

	const next: ComputedErEdge[] = [];
	const pkPortMap = new Map<string, UniqueErPkPort>();

	for (const fk of props.foreignKeys) {
		const fromNode = container.querySelector<HTMLElement>(
			`[data-rv-node="${fk.sourceTable}"]`,
		);
		const toNode = container.querySelector<HTMLElement>(
			`[data-rv-node="${fk.targetTable}"]`,
		);
		if (!fromNode || !toNode) continue;

		const sRect = fromNode.getBoundingClientRect();
		const tRect = toNode.getBoundingClientRect();

		const fromCol = fk.sourceColumns[0] ?? "";
		const toCol = fk.targetColumns[0] ?? "";

		const fromAnchor = fromNode.querySelector<HTMLElement>(
			`[data-rv-anchor="${fk.sourceTable}:${fromCol}"]`,
		);
		const toAnchor = toNode.querySelector<HTMLElement>(
			`[data-rv-anchor="${fk.targetTable}:${toCol}"]`,
		);

		const isFromRight = sRect.left > tRect.left + 8;
		const portX1 = isFromRight
			? sRect.left - cRect.left
			: sRect.right - cRect.left;
		const portX2 = isFromRight
			? tRect.right - cRect.left
			: tRect.left - cRect.left;

		const portY1 = fromAnchor
			? fromAnchor.getBoundingClientRect().top +
				fromAnchor.getBoundingClientRect().height / 2 -
				cRect.top
			: sRect.top + sRect.height / 2 - cRect.top;

		const targetKey = `${fk.targetTable}:${toCol}`;
		const incomingList = incomingByTarget.get(targetKey) ?? [
			fk.constraintName,
		];
		const idx = Math.max(incomingList.indexOf(fk.constraintName), 0);
		const count = incomingList.length;
		const baseY2 = toAnchor
			? toAnchor.getBoundingClientRect().top +
				toAnchor.getBoundingClientRect().height / 2 -
				cRect.top
			: tRect.top + tRect.height / 2 - cRect.top;
		const spread = count > 1 ? (idx - (count - 1) / 2) * 5 : 0;
		const arriveY2 = Math.min(
			Math.max(baseY2 + spread, tRect.top - cRect.top + 8),
			tRect.bottom - cRect.top - 8,
		);

		const dir = portX2 >= portX1 ? 1 : -1;
		// Ferma le punte ~6px prima dei port dot così non si sovrappongono mai al pallino
		const pathX1 = portX1 + dir * 6;
		const pathX2 = portX2 - dir * 6;

		const dx = Math.max(Math.abs(pathX2 - pathX1) * 0.45, 30);
		const cx1 = pathX1 + dir * dx;
		const cx2 = pathX2 - dir * dx;

		const forwardPath = `M ${pathX1} ${portY1} C ${cx1} ${portY1}, ${cx2} ${arriveY2}, ${pathX2} ${arriveY2}`;
		const reversePath = `M ${pathX2} ${arriveY2} C ${cx2} ${arriveY2}, ${cx1} ${portY1}, ${pathX1} ${portY1}`;

		const state = getErEdgeVisualState(fk);
		const dimmed = isErEdgeDimmed(fk);

		// Direzione logica: propagazione ON DELETE (o selezione da riga padre) scorre Padre -> Figlia
		const isReverseFlow =
			state === "cascade" ||
			state === "set-null" ||
			state === "set-default" ||
			(state === "highlight" && isFkRelatedToParentSelection(fk));

		// Particella attiva solo su eventi/hover/pin (mai su blocco, a riposo o archi attenuati)
		const showParticle = !dimmed && state !== "blocked" && state !== "normal";

		// Badge centrato esattamente nel corridoio libero (t = 0.5)
		const pt = evalCubicBezier(
			pathX1,
			portY1,
			cx1,
			portY1,
			cx2,
			arriveY2,
			pathX2,
			arriveY2,
			0.5,
		);

		next.push({
			fk,
			d: forwardPath,
			flowPath: isReverseFlow ? reversePath : forwardPath,
			portX1,
			portY1,
			portX2,
			portY2: baseY2,
			labelX: pt.x,
			labelY: pt.y,
			fkCardX: portX1 + dir * 16,
			fkCardY: portY1 - 13,
			state,
			dimmed,
			showParticle,
		});

		const existingPk = pkPortMap.get(targetKey);
		if (!existingPk || (!dimmed && existingPk.dimmed)) {
			pkPortMap.set(targetKey, {
				key: targetKey,
				x: portX2,
				y: baseY2,
				cardX: portX2 - dir * 16,
				cardY: baseY2 - 15,
				state,
				dimmed,
			});
		}
	}

	computedErEdges.value = next;
	uniqueErPkPorts.value = Array.from(pkPortMap.values());
};

const scheduleComputeErPaths = () => {
	nextTick(() => {
		if (rafId !== null) cancelAnimationFrame(rafId);
		rafId = requestAnimationFrame(() => {
			rafId = null;
			computeErPaths();
		});
	});
};

watch(erContainerRef, (el) => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		resizeObserver = new ResizeObserver(() => {
			scheduleComputeErPaths();
		});
		resizeObserver.observe(el);
		scheduleComputeErPaths();
	}
});

watch(
	() => [
		props.foreignKeys,
		props.tablesData,
		props.tablesSchemas,
		props.tablesDmlDiffs,
		props.lastError,
		activeParentSelection.value,
		activeFkSelection.value,
		hoveredTableNode.value,
	],
	() => {
		scheduleComputeErPaths();
	},
	{ deep: true, immediate: true },
);

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	reducedMotionQuery?.removeEventListener?.("change", updateReducedMotion);
	if (rafId !== null) {
		cancelAnimationFrame(rafId);
		rafId = null;
	}
});

// --- STILI ARCHI SVG ER ---
const getErStrokeClass = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "stroke-red-500 dark:stroke-red-400";
		case "cascade":
			return "stroke-rose-500 dark:stroke-rose-400";
		case "set-null":
			return "stroke-sky-500 dark:stroke-sky-400";
		case "set-default":
		case "highlight":
			return "stroke-emerald-500 dark:stroke-emerald-400";
		default:
			return "stroke-slate-300 dark:stroke-slate-600";
	}
};

const getErDotClass = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "fill-red-500 dark:fill-red-400";
		case "cascade":
			return "fill-rose-500 dark:fill-rose-400";
		case "set-null":
			return "fill-sky-500 dark:fill-sky-400";
		case "set-default":
		case "highlight":
			return "fill-emerald-500 dark:fill-emerald-400";
		default:
			return "fill-slate-400 dark:fill-slate-500";
	}
};

const getErMarkerId = (state: ErEdgeVisualState): string => {
	switch (state) {
		case "blocked":
			return "rv-arrow-blocked";
		case "cascade":
			return "rv-arrow-cascade";
		case "set-null":
			return "rv-arrow-set-null";
		case "set-default":
			return "rv-arrow-set-default";
		case "highlight":
			return "rv-arrow-highlight";
		default:
			return "rv-arrow-normal";
	}
};

const getErEdgeBadgeClass = (
	fk: ForeignKeyRelation,
	state: ErEdgeVisualState,
): string => {
	if (state === "blocked") {
		return "bg-red-600 text-white border-red-700 ring-2 ring-red-500/35";
	}
	if (state === "highlight") {
		return "bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-500/30";
	}
	return getOnDeleteBadgeClass(fk.onDelete);
};

// --- HELPER DIFF & TABELLE ---
const getTableDiffCounts = (tableName: string) => {
	const diffs = props.tablesDmlDiffs[tableName] ?? [];
	let inserted = 0;
	let updated = 0;
	let deleted = 0;
	for (const d of diffs) {
		if (d.status === "inserted") inserted++;
		else if (d.status === "updated") updated++;
		else if (d.status === "deleted") deleted++;
	}
	return { inserted, updated, deleted, hasAny: inserted + updated + deleted > 0 };
};

const getPropagationEffectForTable = (
	tableName: string,
): ForeignKeyRelation | null => {
	if (tableName === props.activeTable) return null;
	const incoming = props.foreignKeys.filter(
		(fk) => fk.sourceTable === tableName && isRelationTriggered(fk),
	);
	return incoming[0] ?? null;
};

const modifiedTableSummaries = computed(() => {
	return orderedTables.value
		.filter((tbl) => getTableDiffCounts(tbl).hasAny)
		.map((tbl) => ({
			tableName: tbl,
			counts: getTableDiffCounts(tbl),
			propagation: getPropagationEffectForTable(tbl),
		}));
});

const getTableColumns = (tableName: string): string[] => {
	const schema = props.tablesSchemas[tableName];
	if (schema && schema.columns.length > 0) {
		return schema.columns.map((c) => c.name);
	}
	const snap = props.tablesData[tableName];
	if (snap && snap.fields.length > 0) {
		return snap.fields;
	}
	const firstDiffRow = props.tablesDmlDiffs[tableName]?.[0]?.row;
	if (firstDiffRow) {
		return Object.keys(firstDiffRow).filter((k) => k !== "_ctid");
	}
	return [];
};

const getColumnSchema = (tableName: string, colName: string) => {
	return (
		props.tablesSchemas[tableName]?.columns.find((c) => c.name === colName) ??
		null
	);
};

const getColumnFkTarget = (tableName: string, colName: string): string | null => {
	const fk = props.foreignKeys.find(
		(rel) =>
			rel.sourceTable === tableName && rel.sourceColumns.includes(colName),
	);
	if (!fk) return null;
	const idx = fk.sourceColumns.indexOf(colName);
	const targetCol = fk.targetColumns[idx] ?? fk.targetColumns[0] ?? "";
	return `${fk.targetTable}.${targetCol} (ON DELETE ${fk.onDelete})`;
};

const getPrimaryKeyCol = (tableName: string): string | null => {
	return props.tablesSchemas[tableName]?.primaryKeyColumns[0] ?? null;
};

const handleParentRowEnter = (tableName: string, row: Record<string, any>) => {
	if (!isParentTable(tableName)) return;
	const pkCol = getPrimaryKeyCol(tableName);
	if (!pkCol || row[pkCol] === null || row[pkCol] === undefined) return;
	hoveredParent.value = {
		tableName,
		pkCol,
		value: String(row[pkCol]),
	};
};

const handleParentRowLeave = () => {
	hoveredParent.value = null;
};

const handleParentRowClick = (tableName: string, row: Record<string, any>) => {
	if (!isParentTable(tableName)) return;
	const pkCol = getPrimaryKeyCol(tableName);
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

const getRowCrossHighlightState = (
	tableName: string,
	row: Record<string, any>,
): "source-selected" | "child-matched" | "dimmed" | "none" => {
	const sel = activeParentSelection.value;
	if (!sel) return "none";

	if (tableName === sel.tableName) {
		const val = row[sel.pkCol];
		return val !== null && val !== undefined && String(val) === sel.value
			? "source-selected"
			: "dimmed";
	}

	const matchingFks = props.foreignKeys.filter(
		(fk) =>
			fk.sourceTable === tableName &&
			fk.targetTable === sel.tableName &&
			fk.targetColumns.includes(sel.pkCol),
	);
	if (matchingFks.length === 0) return "none";

	const isMatched = matchingFks.some((fk) => {
		const idx = fk.targetColumns.indexOf(sel.pkCol);
		const sourceCol = fk.sourceColumns[idx] ?? fk.sourceColumns[0];
		if (!sourceCol) return false;
		const val = row[sourceCol];
		return val !== null && val !== undefined && String(val) === sel.value;
	});

	return isMatched ? "child-matched" : "dimmed";
};

const isCellCrossHighlighted = (
	tableName: string,
	colName: string,
	row: Record<string, any>,
): boolean => {
	const sel = activeParentSelection.value;
	if (!sel) return false;
	if (tableName === sel.tableName && colName === sel.pkCol) {
		return row[colName] !== null && String(row[colName]) === sel.value;
	}
	return props.foreignKeys.some((fk) => {
		if (fk.sourceTable !== tableName || fk.targetTable !== sel.tableName)
			return false;
		const idx = fk.sourceColumns.indexOf(colName);
		if (idx === -1) return false;
		const targetCol = fk.targetColumns[idx] ?? fk.targetColumns[0];
		return (
			targetCol === sel.pkCol &&
			row[colName] !== null &&
			String(row[colName]) === sel.value
		);
	});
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
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-80 line-through";
		default:
			return "text-gray-600 dark:text-gray-400 opacity-65";
	}
};

const isTableInvolvedInFkError = (tableName: string): boolean => {
	if (!blockedRelation.value) return false;
	return (
		blockedRelation.value.sourceTable === tableName ||
		blockedRelation.value.targetTable === tableName
	);
};
</script>

<template>
	<div class="flex-1 p-5 overflow-y-auto flex flex-col gap-4">
		<!-- 1. RICHIAMO VISIVO ERRORE SQLSTATE 23503 / 23001 -->
		<div
			v-if="isFkError && lastError"
			class="shrink-0 rounded-xl border border-red-300 dark:border-red-800/80 bg-red-50/95 dark:bg-red-950/45 p-4 space-y-2 shadow-xs"
		>
			<div class="flex items-center justify-between gap-2 flex-wrap">
				<div
					class="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300"
				>
					<ShieldAlert :size="15" class="shrink-0 animate-pulse" />
					<span>
						Integrità Referenziale: operazione bloccata (SQLSTATE
						{{ lastError.code }})
					</span>
				</div>
				<span
					v-if="blockedRelation"
					class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-600 text-white"
				>
					ON DELETE {{ blockedRelation.onDelete }}
				</span>
			</div>

			<div
				v-if="blockedRelation"
				class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-gray-900/80 border border-red-200 dark:border-red-800/70 font-mono text-[11px] font-semibold text-red-800 dark:text-red-200"
			>
				<Link2 :size="12" class="shrink-0 text-red-500" />
				<span>{{ formatRelationSignature(blockedRelation) }}</span>
			</div>

			<p
				v-if="lastError.friendlyExplanation"
				class="text-xs text-red-900 dark:text-red-200 leading-relaxed"
			>
				{{ lastError.friendlyExplanation }}
			</p>
			<p
				v-if="lastError.detail"
				class="text-[11px] font-mono text-red-700/85 dark:text-red-300/85"
			>
				Dettaglio PostgreSQL: {{ lastError.detail }}
			</p>
		</div>

		<!-- 2. MAPPA ER SVG LIVE DELLE RELAZIONI PK ↔ FK -->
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
					<span>Mappa Relazioni ER live (PK ↔ FK)</span>
				</div>
				<div class="flex items-center gap-2">
					<span
						v-if="pinnedParent || pinnedFkName"
						class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
					>
						<span v-if="pinnedParent">
							{{ pinnedParent.tableName }}.{{
								pinnedParent.pkCol
							}}
							= {{ pinnedParent.value }}
						</span>
						<span v-else>{{ pinnedFkName }}</span>
						<button
							@click="clearSelection"
							title="Rilascia selezione"
							class="hover:text-emerald-950 dark:hover:text-white cursor-pointer"
						>
							<X :size="11" />
						</button>
					</span>
					<span
						class="text-[11px] font-mono text-gray-500 dark:text-gray-400"
					>
						{{ foreignKeys.length }}
						{{
							foreignKeys.length === 1 ? "relazione" : "relazioni"
						}}
					</span>
				</div>
			</div>

			<div
				v-if="orderedTables.length > 0"
				class="p-4 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] space-y-3"
			>
				<!-- Fallback mobile/schermi stretti -->
				<div
					v-if="foreignKeys.length > 0"
					class="flex flex-wrap gap-2 md:hidden"
				>
					<button
						v-for="fk in foreignKeys"
						:key="'mob-fk-' + fk.constraintName"
						@click="togglePinFk(fk.constraintName)"
						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold cursor-pointer"
						:class="
							getErEdgeBadgeClass(fk, getErEdgeVisualState(fk))
						"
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
								erColumns.hasJunction
									? 'md:grid-cols-[172px_124px_180px_124px_180px]'
									: 'md:grid-cols-[180px_136px_188px]'
							"
						>
							<!-- Colonna 1: Tabelle Padre (centrata verticalmente) -->
							<div
								class="md:col-start-1 self-center flex flex-col gap-3 min-w-0"
							>
								<div
									v-for="tbl in erColumns.left"
									:key="'er-l-' + tbl"
									:data-rv-node="tbl"
									@mouseenter="hoveredTableNode = tbl"
									@mouseleave="hoveredTableNode = null"
									class="rounded-lg border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-all duration-200"
									:class="[
										isTableInvolvedInFkError(tbl)
											? 'border-red-400 dark:border-red-700 ring-2 ring-red-500/25'
											: isTableHighlightedByEr(tbl) ||
												  activeParentSelection?.tableName ===
														tbl
												? 'border-emerald-500 ring-2 ring-emerald-500/25'
												: 'border-emerald-200/90 dark:border-emerald-800/70',
										isErNodeDimmed(tbl)
											? 'opacity-35'
											: 'opacity-100',
									]"
								>
									<div
										class="px-2.5 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-1.5"
									>
										<span
											class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100 truncate inline-flex items-center gap-1"
										>
											<Table
												:size="11"
												class="text-emerald-600 dark:text-emerald-400 shrink-0"
											/>
											<span>{{ tbl }}</span>
										</span>
										<span
											class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300"
										>
											Padre
										</span>
									</div>
									<div
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<div
											v-for="col in getKeyColumnsForErNode(
												tbl,
											)"
											:key="col.name"
											:data-rv-anchor="`${tbl}:${col.name}`"
											class="px-2.5 py-1 flex items-center justify-between gap-2 font-mono text-[10px]"
										>
											<span
												class="text-gray-800 dark:text-gray-200 truncate"
											>
												{{ col.name }}
											</span>
											<div class="flex items-center gap-1">
												<span
													v-if="col.isPrimaryKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
												>
													<Key :size="8" /> PK
												</span>
												<span
													v-if="col.isForeignKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
												>
													<Link2 :size="8" /> FK
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>

							<!-- Colonna 3 (solo con Tabella Ponte M:N): Intermedie / Figlie (Col 2 = corridoio 124px) -->
							<div
								v-if="erColumns.hasJunction"
								class="md:col-start-3 self-center flex flex-col gap-3 min-w-0"
							>
								<div
									v-for="tbl in erColumns.middle"
									:key="'er-m-' + tbl"
									:data-rv-node="tbl"
									@mouseenter="hoveredTableNode = tbl"
									@mouseleave="hoveredTableNode = null"
									class="rounded-lg border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-all duration-200"
									:class="[
										isTableInvolvedInFkError(tbl)
											? 'border-red-400 dark:border-red-700 ring-2 ring-red-500/25'
											: isTableHighlightedByEr(tbl)
												? 'border-emerald-500 ring-2 ring-emerald-500/25'
												: 'border-gray-200 dark:border-gray-800',
										isErNodeDimmed(tbl)
											? 'opacity-35'
											: 'opacity-100',
									]"
								>
									<div
										class="px-2.5 py-1.5 bg-gray-100/80 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-1.5"
									>
										<span
											class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100 truncate inline-flex items-center gap-1"
										>
											<Table
												:size="11"
												class="text-purple-500 shrink-0"
											/>
											<span>{{ tbl }}</span>
										</span>
										<span
											class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
										>
											Figlia
										</span>
									</div>
									<div
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<div
											v-for="col in getKeyColumnsForErNode(
												tbl,
											)"
											:key="col.name"
											:data-rv-anchor="`${tbl}:${col.name}`"
											class="px-2.5 py-1 flex items-center justify-between gap-2 font-mono text-[10px]"
										>
											<span
												class="text-gray-800 dark:text-gray-200 truncate"
											>
												{{ col.name }}
											</span>
											<div class="flex items-center gap-1">
												<span
													v-if="col.isPrimaryKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
												>
													<Key :size="8" /> PK
												</span>
												<span
													v-if="col.isForeignKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
												>
													<Link2 :size="8" /> FK
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>

							<!-- Ultima colonna: Figlie (col 3 in 2-tier) oppure Tabella Ponte M:N (col 5 in 3-tier) -->
							<div
								:class="
									erColumns.hasJunction
										? 'md:col-start-5'
										: 'md:col-start-3'
								"
								class="self-center flex flex-col gap-3 min-w-0"
							>
								<div
									v-for="tbl in erColumns.right"
									:key="'er-r-' + tbl"
									:data-rv-node="tbl"
									@mouseenter="hoveredTableNode = tbl"
									@mouseleave="hoveredTableNode = null"
									class="rounded-lg border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-all duration-200"
									:class="[
										isTableInvolvedInFkError(tbl)
											? 'border-red-400 dark:border-red-700 ring-2 ring-red-500/25'
											: isTableHighlightedByEr(tbl)
												? 'border-emerald-500 ring-2 ring-emerald-500/25'
												: isJunctionTable(tbl)
													? 'border-purple-300 dark:border-purple-700'
													: 'border-gray-200 dark:border-gray-800',
										isErNodeDimmed(tbl)
											? 'opacity-35'
											: 'opacity-100',
									]"
								>
									<div
										class="px-2.5 py-1.5 border-b flex items-center justify-between gap-1.5"
										:class="
											isJunctionTable(tbl)
												? 'bg-purple-50/90 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800/70'
												: 'bg-gray-100/80 dark:bg-gray-800/70 border-gray-200 dark:border-gray-800'
										"
									>
										<span
											class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100 truncate inline-flex items-center gap-1"
										>
											<Link2
												v-if="isJunctionTable(tbl)"
												:size="11"
												class="text-purple-500 shrink-0"
											/>
											<Table
												v-else
												:size="11"
												class="text-purple-500 shrink-0"
											/>
											<span>{{ tbl }}</span>
										</span>
										<span
											class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold"
											:class="
												isJunctionTable(tbl)
													? 'bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300'
													: 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
											"
										>
											{{
												isJunctionTable(tbl)
													? "Ponte M:N"
													: "Figlia"
											}}
										</span>
									</div>
									<div
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<div
											v-for="col in getKeyColumnsForErNode(
												tbl,
											)"
											:key="col.name"
											:data-rv-anchor="`${tbl}:${col.name}`"
											class="px-2.5 py-1 flex items-center justify-between gap-2 font-mono text-[10px]"
										>
											<span
												class="text-gray-800 dark:text-gray-200 truncate"
											>
												{{ col.name }}
											</span>
											<div class="flex items-center gap-1">
												<span
													v-if="col.isPrimaryKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
												>
													<Key :size="8" /> PK
												</span>
												<span
													v-if="col.isForeignKey"
													class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
												>
													<Link2 :size="8" /> FK
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<!-- Overlay SVG curve Bezier animate (desktop md+) -->
						<svg
							v-if="computedErEdges.length > 0"
							class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
						>
							<defs>
								<marker
									id="rv-arrow-normal"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-slate-400 dark:fill-slate-500"
									/>
								</marker>
								<marker
									id="rv-arrow-highlight"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-emerald-500 dark:fill-emerald-400"
									/>
								</marker>
								<marker
									id="rv-arrow-blocked"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-red-500 dark:fill-red-400"
									/>
								</marker>
								<marker
									id="rv-arrow-cascade"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-rose-500 dark:fill-rose-400"
									/>
								</marker>
								<marker
									id="rv-arrow-set-null"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-sky-500 dark:fill-sky-400"
									/>
								</marker>
								<marker
									id="rv-arrow-set-default"
									markerWidth="5"
									markerHeight="5"
									refX="4.5"
									refY="2.5"
									orient="auto"
								>
									<path
										d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
										class="fill-emerald-500 dark:fill-emerald-400"
									/>
								</marker>
							</defs>

							<g
								v-for="item in computedErEdges"
								:key="item.fk.constraintName"
								:class="
									item.dimmed
										? 'opacity-25 transition-opacity duration-200'
										: 'opacity-100 transition-opacity duration-200'
								"
							>
								<!-- Area di hit trasparente per hover/click comodo -->
								<path
									:d="item.d"
									fill="none"
									stroke="transparent"
									stroke-width="14"
									class="pointer-events-auto cursor-pointer"
									@mouseenter="
										hoveredFkName = item.fk.constraintName
									"
									@mouseleave="hoveredFkName = null"
									@click="togglePinFk(item.fk.constraintName)"
								/>
								<!-- Track base discreto -->
								<path
									:d="item.flowPath"
									fill="none"
									:stroke-width="
										item.state === 'normal' ? 1.8 : 2.8
									"
									:stroke-opacity="
										item.state === 'normal' ? 0.55 : 0.22
									"
									:class="getErStrokeClass(item.state)"
								/>
								<!-- Curva animata solo su eventi/interazione (a riposo linea discreta e pulita) -->
								<path
									:d="item.flowPath"
									fill="none"
									:stroke-width="
										item.state === 'normal' ? 1.5 : 2.2
									"
									:stroke-dasharray="
										item.state === 'normal' || item.dimmed
											? undefined
											: '6 6'
									"
									:marker-end="`url(#${getErMarkerId(item.state)})`"
									:class="[
										getErStrokeClass(item.state),
										item.dimmed
											? ''
											: item.state === 'blocked'
												? 'rv-edge-blocked'
												: item.state === 'normal'
													? ''
													: 'rv-edge-flow-active',
									]"
								/>
								<!-- Particella luminosa su hover/pin/propagazione (mai su blocco, a riposo o reduced-motion) -->
								<circle
									v-if="
										item.showParticle &&
										!prefersReducedMotion
									"
									:key="item.flowPath"
									r="3.2"
									:class="getErDotClass(item.state)"
								>
									<animateMotion
										dur="1.9s"
										repeatCount="indefinite"
										:path="item.flowPath"
									/>
								</circle>

								<!-- Port handle circolare lato FK (8px, fill adattivo Light/Dark) -->
								<circle
									:cx="item.portX1"
									:cy="item.portY1"
									r="4"
									stroke-width="2"
									class="fill-white dark:fill-slate-900"
									:class="getErStrokeClass(item.state)"
								/>
							</g>

							<!-- Port handle circolare deduplicato lato PK (1 per ancora PK unica) -->
							<circle
								v-for="pk in uniqueErPkPorts"
								:key="'rv-pk-port-' + pk.key"
								:cx="pk.x"
								:cy="pk.y"
								r="4"
								stroke-width="2"
								class="fill-white dark:fill-slate-900 transition-opacity duration-200"
								:class="[
									getErStrokeClass(pk.state),
									pk.dimmed ? 'opacity-25' : 'opacity-100',
								]"
							/>
						</svg>

						<!-- Badge HTML compatti al centro del corridoio (t = 0.5) + cardinalità 1 (deduplicata) / N -->
						<div
							v-if="computedErEdges.length > 0"
							class="hidden md:block absolute inset-0 pointer-events-none z-20"
						>
							<template
								v-for="item in computedErEdges"
								:key="'er-lbl-' + item.fk.constraintName"
							>
								<span
									:style="{
										left: `${item.fkCardX}px`,
										top: `${item.fkCardY}px`,
									}"
									class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-gray-500 dark:text-gray-400 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-gray-200/70 dark:border-gray-700/70 transition-opacity duration-200"
									:class="item.dimmed ? 'opacity-25' : ''"
								>
									N
								</span>
								<button
									:style="{
										left: `${item.labelX}px`,
										top: `${item.labelY}px`,
									}"
									@mouseenter="
										hoveredFkName = item.fk.constraintName
									"
									@mouseleave="hoveredFkName = null"
									@click="togglePinFk(item.fk.constraintName)"
									:title="`${formatRelationSignature(item.fk)} · ON DELETE ${item.fk.onDelete}`"
									class="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border shadow-xs font-mono text-[9px] font-bold whitespace-nowrap transition-all duration-200"
									:class="[
										getErEdgeBadgeClass(
											item.fk,
											item.state,
										),
										item.dimmed
											? 'opacity-25'
											: 'opacity-100',
									]"
								>
									<span v-if="item.state === 'blocked'">
										✕ {{ item.fk.onDelete }}
									</span>
									<span v-else>{{ item.fk.onDelete }}</span>
								</button>
							</template>

							<!-- Un solo micro-badge 1 per ciascuna ancora PK unica -->
							<span
								v-for="pk in uniqueErPkPorts"
								:key="'rv-pk-card-' + pk.key"
								:style="{
									left: `${pk.cardX}px`,
									top: `${pk.cardY}px`,
								}"
								class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-emerald-200/80 dark:border-emerald-800/80 transition-opacity duration-200"
								:class="pk.dimmed ? 'opacity-25' : ''"
							>
								1
							</span>
						</div>
					</div>
				</div>

				<!-- Mini suggerimento interattivo -->
				<p
					v-if="foreignKeys.length > 0"
					class="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 pt-1"
				>
					<MousePointerClick
						:size="12"
						class="text-emerald-500 shrink-0"
					/>
					<span>
						Passa il mouse o clicca su una riga della tabella padre
						(o su un arco) per evidenziare subito tutte le righe
						figlie collegate.
					</span>
				</p>
			</div>

			<div
				v-else
				class="px-4 py-4 text-xs text-gray-500 dark:text-gray-400 text-center"
			>
				Nessuna tabella presente nello schema
				<code class="font-mono">public</code>.
			</div>
		</div>

		<!-- 3. RIEPILOGO PROPAGAZIONE MUTAZIONE MULTI-TABELLA -->
		<div
			v-if="modifiedTableSummaries.length > 0"
			class="shrink-0 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 space-y-2"
		>
			<div
				class="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
			>
				<Sparkles :size="13" class="shrink-0" />
				<span>Effetto live sulle tabelle coinvolte</span>
			</div>
			<div class="flex flex-wrap gap-2">
				<div
					v-for="item in modifiedTableSummaries"
					:key="item.tableName"
					class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-white/90 dark:bg-gray-900/90 border-gray-200 dark:border-gray-700 text-[11px] font-mono"
				>
					<span class="font-bold text-gray-800 dark:text-gray-100">
						{{ item.tableName }}
					</span>
					<span
						v-if="item.counts.inserted > 0"
						class="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]"
					>
						+{{ item.counts.inserted }}
					</span>
					<span
						v-if="item.counts.updated > 0"
						class="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-bold text-[10px]"
					>
						~{{ item.counts.updated }}
					</span>
					<span
						v-if="item.counts.deleted > 0"
						class="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 font-bold text-[10px]"
					>
						-{{ item.counts.deleted }}
					</span>
					<span
						v-if="item.propagation"
						class="px-1.5 py-0.5 rounded text-[9px] font-bold border"
						:class="getOnDeleteBadgeClass(item.propagation.onDelete)"
					>
						{{ item.propagation.onDelete }}
					</span>
				</div>
			</div>
		</div>

		<!-- 4. STACK VERTICALE A PIENA LARGHEZZA (PADRI → FIGLIE → PONTE M:N) -->
		<div
			v-if="orderedTables.length > 0"
			class="shrink-0 flex flex-col gap-3.5"
		>
			<div
				v-for="tbl in orderedTables"
				:key="tbl"
				class="shrink-0 rounded-xl border bg-white dark:bg-gray-900 shadow-xs overflow-hidden flex flex-col transition-all"
				:class="
					isTableInvolvedInFkError(tbl)
						? 'border-red-400 dark:border-red-700 ring-1 ring-red-500/25'
						: isTableHighlightedByEr(tbl) ||
							  activeParentSelection?.tableName === tbl
							? 'border-emerald-500 ring-1 ring-emerald-500/25'
							: getTableDiffCounts(tbl).hasAny
								? 'border-emerald-400 dark:border-emerald-700'
								: tbl === activeTable
									? 'border-emerald-300/80 dark:border-emerald-800/80'
									: 'border-gray-200 dark:border-gray-800'
				"
			>
				<!-- Header Tabella + Sotto-badge collegamenti FK -->
				<div
					class="px-3.5 py-2.5 bg-gray-100/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 flex flex-col gap-1.5"
				>
					<div
						class="flex items-center justify-between gap-2 flex-wrap"
					>
						<div class="flex items-center gap-2 min-w-0 flex-wrap">
							<Table
								:size="13"
								class="shrink-0"
								:class="
									isParentTable(tbl)
										? 'text-emerald-600 dark:text-emerald-400'
										: 'text-purple-500 dark:text-purple-400'
								"
							/>
							<span
								class="font-mono text-xs font-bold text-gray-900 dark:text-gray-100"
							>
								{{ tbl }}
							</span>
							<span
								v-if="getTableRoleLabel(tbl)"
								class="px-1.5 py-0.5 rounded text-[9px] font-semibold"
								:class="
									isJunctionTable(tbl)
										? 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300'
										: isParentTable(tbl)
											? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
											: 'bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
								"
							>
								{{ getTableRoleLabel(tbl) }}
							</span>
							<span
								v-if="isParentTable(tbl)"
								class="text-[10px] text-gray-400 dark:text-gray-500 hidden sm:inline"
							>
								(clicca o passa su una riga per filtrare i
								figli)
							</span>
						</div>

						<div class="flex items-center gap-1.5 flex-wrap">
							<!-- Badge effetto propagazione sulla tabella figlia -->
							<span
								v-if="getPropagationEffectForTable(tbl)"
								class="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border"
								:class="
									getOnDeleteBadgeClass(
										getPropagationEffectForTable(tbl)!
											.onDelete,
									)
								"
							>
								Effetto
								{{ getPropagationEffectForTable(tbl)!.onDelete }}
							</span>

							<!-- Contatori diff -->
							<template v-if="getTableDiffCounts(tbl).hasAny">
								<span
									v-if="getTableDiffCounts(tbl).inserted > 0"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
								>
									<Plus :size="9" />
									{{ getTableDiffCounts(tbl).inserted }}
								</span>
								<span
									v-if="getTableDiffCounts(tbl).updated > 0"
									class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
								>
									~{{ getTableDiffCounts(tbl).updated }}
								</span>
								<span
									v-if="getTableDiffCounts(tbl).deleted > 0"
									class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
								>
									<Minus :size="9" />
									{{ getTableDiffCounts(tbl).deleted }}
								</span>
							</template>

							<span
								class="text-[10px] font-mono text-gray-500 dark:text-gray-400"
							>
								{{ tablesData[tbl]?.rows.length ?? 0 }}
								{{
									(tablesData[tbl]?.rows.length ?? 0) === 1
										? "riga"
										: "righe"
								}}
							</span>
						</div>
					</div>

					<!-- Sotto-badge espliciti FK uscenti (tabelle figlie e ponte) -->
					<div
						v-if="getOutgoingFks(tbl).length > 0"
						class="flex flex-wrap gap-1.5"
					>
						<button
							v-for="fk in getOutgoingFks(tbl)"
							:key="'sub-' + fk.constraintName"
							@mouseenter="hoveredFkName = fk.constraintName"
							@mouseleave="hoveredFkName = null"
							@click="togglePinFk(fk.constraintName)"
							class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] transition-colors cursor-pointer"
							:class="
								isRelationBlocked(fk)
									? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-200 border-red-300 dark:border-red-700 font-bold'
									: activeFkSelection === fk.constraintName
										? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border-emerald-400 dark:border-emerald-700 font-semibold'
										: getOnDeleteBadgeClass(fk.onDelete)
							"
						>
							<span
								>↳ {{ formatColumns(fk.sourceColumns) }} →
								{{ fk.targetTable }}.{{
									formatColumns(fk.targetColumns)
								}}</span
							>
							<span class="opacity-55">·</span>
							<span>1:N</span>
							<span class="opacity-55">·</span>
							<span class="font-bold"
								>ON DELETE {{ fk.onDelete }}</span
							>
						</button>
					</div>
				</div>

				<!-- Tabella Dati / Diff a piena larghezza -->
				<div class="overflow-x-auto">
					<table
						class="w-full text-left border-collapse font-mono text-xs"
					>
						<thead>
							<tr
								class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
							>
								<th
									v-if="getTableDiffCounts(tbl).hasAny"
									class="px-3 py-2 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-semibold whitespace-nowrap"
								>
									Stato
								</th>
								<th
									v-for="col in getTableColumns(tbl)"
									:key="col"
									class="px-3 py-2 text-[10px] font-semibold text-gray-600 dark:text-gray-300 whitespace-nowrap"
								>
									<div
										class="inline-flex items-center gap-1.5"
									>
										<span>{{ col }}</span>
										<span
											v-if="
												getColumnSchema(tbl, col)
													?.isPrimaryKey
											"
											title="Chiave Primaria (PK)"
											class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
										>
											<Key :size="9" />
											PK
										</span>
										<span
											v-if="
												getColumnSchema(tbl, col)
													?.isForeignKey
											"
											:title="
												getColumnFkTarget(tbl, col) ??
												'Chiave Esterna (FK)'
											"
											class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
										>
											<Link2 :size="9" />
											FK
										</span>
									</div>
								</th>
							</tr>
						</thead>

						<!-- MODALITÀ DIFF LIVE MULTI-TABELLA -->
						<tbody
							v-if="getTableDiffCounts(tbl).hasAny"
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="diff in tablesDmlDiffs[tbl]"
								:key="diff.ctid + '-' + diff.status"
								@mouseenter="
									diff.status !== 'deleted' &&
										handleParentRowEnter(tbl, diff.row)
								"
								@mouseleave="handleParentRowLeave"
								@click="
									diff.status !== 'deleted' &&
										handleParentRowClick(tbl, diff.row)
								"
								:class="[
									getDiffRowClass(diff.status),
									isParentTable(tbl) &&
									diff.status !== 'deleted'
										? 'cursor-pointer'
										: '',
									getRowCrossHighlightState(tbl, diff.row) ===
									'source-selected'
										? 'ring-1 ring-inset ring-emerald-500'
										: getRowCrossHighlightState(
													tbl,
													diff.row,
											  ) === 'child-matched'
											? 'ring-1 ring-inset ring-purple-500'
											: '',
								]"
							>
								<td class="px-3 py-2 whitespace-nowrap">
									<span
										v-if="diff.status === 'inserted'"
										class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
									>
										+ NUOVA
									</span>
									<span
										v-else-if="diff.status === 'updated'"
										class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
									>
										~ MODIFICATA
									</span>
									<span
										v-else-if="diff.status === 'deleted'"
										class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline inline-block"
									>
										- ELIMINATA
									</span>
									<span
										v-else
										class="text-[10px] text-gray-400 dark:text-gray-600"
									>
										·
									</span>
								</td>

								<td
									v-for="col in getTableColumns(tbl)"
									:key="col"
									class="px-3 py-2 whitespace-nowrap"
								>
									<template v-if="diff.changedColumns[col]">
										<span
											class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded"
											:class="
												isNullValue(
													diff.changedColumns[col]
														?.after,
												)
													? 'bg-sky-100 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200'
													: 'bg-amber-200/70 dark:bg-amber-900/60 text-amber-950 dark:text-amber-100'
											"
										>
											<span
												class="line-through opacity-70"
											>
												{{
													formatValue(
														diff.changedColumns[col]
															?.before,
													)
												}}
											</span>
											<ArrowRight :size="10" />
											<span
												class="font-bold"
												:class="
													isNullValue(
														diff.changedColumns[col]
															?.after,
													)
														? 'italic'
														: ''
												"
											>
												{{
													formatValue(
														diff.changedColumns[col]
															?.after,
													)
												}}
											</span>
										</span>
									</template>
									<span
										v-else
										:class="
											isNullValue(diff.row[col])
												? 'italic text-sky-600 dark:text-sky-400 font-semibold'
												: ''
										"
									>
										{{ formatValue(diff.row[col]) }}
									</span>
								</td>
							</tr>
						</tbody>

						<!-- MODALITÀ SNAPSHOT CORRENTE CON CROSS-HIGHLIGHT -->
						<tbody
							v-else-if="(tablesData[tbl]?.rows.length ?? 0) > 0"
							class="divide-y divide-gray-100 dark:divide-gray-800/70"
						>
							<tr
								v-for="(row, rowIdx) in tablesData[tbl]?.rows ??
								[]"
								:key="row._ctid || rowIdx"
								@mouseenter="handleParentRowEnter(tbl, row)"
								@mouseleave="handleParentRowLeave"
								@click="handleParentRowClick(tbl, row)"
								class="transition-all"
								:class="[
									isParentTable(tbl) ? 'cursor-pointer' : '',
									getRowCrossHighlightState(tbl, row) ===
									'source-selected'
										? 'bg-emerald-50/90 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100 font-semibold'
										: getRowCrossHighlightState(
													tbl,
													row,
											  ) === 'child-matched'
											? 'bg-purple-50/85 dark:bg-purple-950/40 text-purple-950 dark:text-purple-100 font-semibold'
											: getRowCrossHighlightState(
														tbl,
														row,
												  ) === 'dimmed'
												? 'opacity-35 text-gray-500 dark:text-gray-500'
												: 'hover:bg-gray-50/80 dark:hover:bg-gray-800/40 text-gray-800 dark:text-gray-200',
								]"
							>
								<td
									v-for="col in getTableColumns(tbl)"
									:key="col"
									class="px-3 py-2 whitespace-nowrap"
								>
									<span
										:class="
											isCellCrossHighlighted(
												tbl,
												col,
												row,
											)
												? 'px-1.5 py-0.5 rounded bg-emerald-200/80 dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 font-bold'
												: isNullValue(row[col])
													? 'italic text-sky-600 dark:text-sky-400 font-semibold'
													: ''
										"
									>
										{{ formatValue(row[col]) }}
									</span>
								</td>
							</tr>
						</tbody>

						<!-- TABELLA VUOTA -->
						<tbody v-else>
							<tr>
								<td
									:colspan="
										Math.max(getTableColumns(tbl).length, 1)
									"
									class="px-4 py-4 text-center text-[11px] text-gray-400 dark:text-gray-500 italic"
								>
									0 righe presenti in questa tabella.
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</div>

		<!-- STATO VUOTO -->
		<div
			v-else
			class="shrink-0 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-xs text-gray-500 dark:text-gray-400"
		>
			Nessuna tabella presente nello schema
			<code class="font-mono">public</code>. Ripristina il dataset o crea
			una tabella con <code class="font-mono">CREATE TABLE</code>.
		</div>

		<!-- SLOT HINT / ERRORI -->
		<div class="shrink-0 text-center">
			<slot name="hint" />
		</div>
	</div>
</template>

<style scoped>
@keyframes rv-dash-flow {
	from {
		stroke-dashoffset: 24;
	}
	to {
		stroke-dashoffset: 0;
	}
}

@keyframes rv-pulse-block {
	0%,
	100% {
		stroke-opacity: 0.45;
	}
	50% {
		stroke-opacity: 1;
	}
}

.rv-edge-flow-idle {
	animation: rv-dash-flow 2.4s linear infinite;
}

.rv-edge-flow-active {
	animation: rv-dash-flow 1.05s linear infinite;
}

.rv-edge-blocked {
	animation: rv-pulse-block 1.3s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
	.rv-edge-flow-idle,
	.rv-edge-flow-active,
	.rv-edge-blocked {
		animation: none;
	}
}
</style>
