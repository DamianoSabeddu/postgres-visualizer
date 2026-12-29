<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
	ArrowLeft,
	ArrowRight,
	ArrowDown,
	RotateCcw,
	Key,
	Link2,
	Table,
	Database,
	ShieldCheck,
	ShieldAlert,
	Trash2,
	Terminal,
	Sparkles,
	CheckCircle2,
	XCircle,
	AlertTriangle,
} from "lucide-vue-next";
import type {
	WhiteboardFrame,
	FlowColumn,
	FlowRow,
	SkeletonCol,
	RelationGraphEdge,
	RelationGraphEdgeState,
	RelationGraphRow,
	RelationGraphTable,
	JoinMatchEdge,
	JoinMatchNullIndicator,
	JoinMatchRow,
} from "../../data/lessons";
import GroupByMotionScene from "./GroupByMotionScene.vue";

const props = defineProps<{
	frames: WhiteboardFrame[];
	frameIndex: number;
}>();

const emit = defineEmits<{
	(e: "update:frameIndex", index: number): void;
}>();

const safeFrameIndex = computed(() => {
	if (props.frames.length === 0) return 0;
	return Math.min(Math.max(0, props.frameIndex), props.frames.length - 1);
});

const currentFrame = computed<WhiteboardFrame | undefined>(
	() => props.frames[safeFrameIndex.value] ?? props.frames[0],
);

const isFirst = computed(() => safeFrameIndex.value <= 0);
const isLast = computed(() => safeFrameIndex.value >= props.frames.length - 1);

const goPrev = () => {
	if (!isFirst.value) emit("update:frameIndex", safeFrameIndex.value - 1);
};

const goNext = () => {
	if (!isLast.value) emit("update:frameIndex", safeFrameIndex.value + 1);
};

const replay = () => {
	emit("update:frameIndex", 0);
};

const isMotionFlipActive = ref(false);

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
			return "bg-emerald-100/90 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium border-l-emerald-500 dark:border-l-emerald-400 border-b-emerald-300/80 dark:border-b-emerald-500/35 shadow-[inset_0_1px_0_rgba(110,231,183,0.75)] dark:shadow-[inset_0_1px_0_rgba(16,185,129,0.35)]";
		case "inserted":
			return "bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-50 font-medium border-l-emerald-500 dark:border-l-emerald-400 border-b-emerald-300/80 dark:border-b-emerald-500/35";
		case "updated":
			return "bg-amber-50/95 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100 border-l-amber-500 dark:border-l-amber-400 border-b-amber-200/80 dark:border-b-amber-800/60";
		case "deleted":
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-l-red-500 dark:border-l-red-400 border-b-red-200/80 dark:border-b-red-900/60 opacity-75 line-through";
		case "dimmed":
			return "text-slate-500 dark:text-slate-400 border-l-transparent border-b-gray-100 dark:border-b-gray-800/70 opacity-45";
		default:
			return "text-gray-800 dark:text-gray-200 border-l-transparent border-b-gray-100 dark:border-b-gray-800/70";
	}
};

// --- MOTORE KEYNOTE MAGIC MOVE PER SCENE 'table-flow' ---
type NavDirection = "forward" | "back";
type MagicItemState = "entering" | "staying" | "exiting";
type MagicMoveKind = "double" | "single-row" | "single-col" | "cell-only";
type MagicPhase = "idle" | "prepare" | "active";
type MagicPulseTone = "emerald" | "amber" | "red";

interface EffectiveFlowColumn {
	key: string;
	label: string;
	isInfo?: boolean;
	infoTooltip?: string;
	highlight?: FlowColumn["highlight"];
}

interface EffectiveTableFlow {
	tableName: string;
	headerTitle: string;
	isProjectedResult: boolean;
	isColumnProjection: boolean;
	columns: EffectiveFlowColumn[];
	rows: FlowRow[];
	colBasisMap: Record<string, number>;
	minWidthPx: number;
	showSecondaryOutput: boolean;
	outputTitle?: string;
	outputColumns?: string[];
	outputRows?: Record<string, string>[];
	note?: string;
}

interface MagicFlowCol extends EffectiveFlowColumn {
	state: MagicItemState;
	basisFrom: number;
	basisTo: number;
}

interface MagicFlowRow {
	key: string;
	data: FlowRow;
	state: MagicItemState;
	pulse: MagicPulseTone | null;
	pulsingCells: Record<string, MagicPulseTone>;
}

interface MagicTimingVars {
	rowExitFadeDelay: number;
	rowExitFadeDur: number;
	rowExitCollapseDelay: number;
	rowExitCollapseDur: number;
	rowEnterExpandDelay: number;
	rowEnterExpandDur: number;
	rowEnterFadeDelay: number;
	rowEnterFadeDur: number;
	colExitFadeDelay: number;
	colExitFadeDur: number;
	colExitCollapseDelay: number;
	colExitCollapseDur: number;
	colEnterExpandDelay: number;
	colEnterExpandDur: number;
	colEnterFadeDelay: number;
	colEnterFadeDur: number;
	colStayDelay: number;
	colStayDur: number;
}

const INFO_COL_KEY = "__info__";
const BASE_DURATION_MS: Record<MagicMoveKind, number> = {
	double: 1900,
	"single-row": 1100,
	"single-col": 1100,
	"cell-only": 850,
};
const CLEANUP_MARGIN_MS = 60;

const DEFAULT_TIMING_VARS: MagicTimingVars = {
	rowExitFadeDelay: 0,
	rowExitFadeDur: 400,
	rowExitCollapseDelay: 300,
	rowExitCollapseDur: 800,
	rowEnterExpandDelay: 0,
	rowEnterExpandDur: 750,
	rowEnterFadeDelay: 350,
	rowEnterFadeDur: 450,
	colExitFadeDelay: 0,
	colExitFadeDur: 400,
	colExitCollapseDelay: 300,
	colExitCollapseDur: 800,
	colEnterExpandDelay: 0,
	colEnterExpandDur: 750,
	colEnterFadeDelay: 350,
	colEnterFadeDur: 450,
	colStayDelay: 300,
	colStayDur: 800,
};

const whiteboardRootRef = ref<HTMLElement | null>(null);
const navDirection = ref<NavDirection>("forward");
const conceptGeneration = ref(0);
const revealState = ref<"ready" | "pending" | "revealed">("ready");

const mmPhase = ref<MagicPhase>("idle");
const mmRenderCols = ref<MagicFlowCol[]>([]);
const mmRenderRows = ref<MagicFlowRow[]>([]);
const mmActiveMeta = ref<EffectiveTableFlow | null>(null);
const mmTimingVars = ref<MagicTimingVars>({ ...DEFAULT_TIMING_VARS });
const mmPulseCycle = ref(0);

let mmCleanupTimer: ReturnType<typeof setTimeout> | null = null;
let mmRaf1: number | null = null;
let mmRaf2: number | null = null;
let revealObserver: IntersectionObserver | null = null;
let revealRafId: number | null = null;

type TableFlowScene = Extract<WhiteboardFrame["scene"], { kind: "table-flow" }>;

const areTableFlowSnapshotsEqual = (
	a: TableFlowScene,
	b: TableFlowScene,
): boolean => {
	if (a.tableName !== b.tableName) return false;
	if (a.columns.length !== b.columns.length) return false;
	for (let i = 0; i < a.columns.length; i++) {
		const ca = a.columns[i];
		const cb = b.columns[i];
		if (
			!ca ||
			!cb ||
			ca.key !== cb.key ||
			ca.label !== cb.label ||
			(ca.highlight ?? "normal") !== (cb.highlight ?? "normal")
		) {
			return false;
		}
	}
	if (a.rows.length !== b.rows.length) return false;
	for (let i = 0; i < a.rows.length; i++) {
		const ra = a.rows[i];
		const rb = b.rows[i];
		if (
			!ra ||
			!rb ||
			ra.id !== rb.id ||
			ra.status !== rb.status ||
			ra.ctid !== rb.ctid ||
			ra.prevCtid !== rb.prevCtid
		) {
			return false;
		}
		for (const col of a.columns) {
			if (ra.cells[col.key] !== rb.cells[col.key]) return false;
		}
	}
	return true;
};

const computeColumnWeights = (
	columns: EffectiveFlowColumn[],
	rows: FlowRow[],
): { basisMap: Record<string, number>; minWidthPx: number } => {
	const weights: Record<string, number> = {};
	let totalWeight = 0;

	for (const col of columns) {
		let w = 1;
		if (col.isInfo) {
			const hasPrevCtid = rows.some((r) => Boolean(r.prevCtid));
			const hasCtid = rows.some((r) => Boolean(r.ctid));
			const hasDmlBadge = rows.some(
				(r) =>
					r.status === "inserted" ||
					r.status === "updated" ||
					r.status === "deleted",
			);
			w = hasPrevCtid ? 1.55 : hasCtid ? 1.32 : hasDmlBadge ? 1.2 : 0.92;
		} else {
			const lengths: number[] = [];
			let allCompactNumeric = rows.length > 0;
			let allBooleanOrShort = rows.length > 0;

			for (const r of rows) {
				const diff = r.changedCells?.[col.key];
				const text = diff
					? `${diff.before} -> ${diff.after}`
					: (r.cells[col.key] ?? "");
				const len = text.length;
				lengths.push(len);
				if (!/^-?\d+(\.\d+)?$/.test(text) || len > 4) {
					allCompactNumeric = false;
				}
				if (
					text !== "true" &&
					text !== "false" &&
					text !== "NULL" &&
					len > 6
				) {
					allBooleanOrShort = false;
				}
			}

			const avgLen =
				lengths.length > 0
					? lengths.reduce((sum, n) => sum + n, 0) / lengths.length
					: col.label.length;
			const maxLen =
				lengths.length > 0 ? Math.max(...lengths) : col.label.length;
			const keyLower = col.key.toLowerCase();

			if (
				keyLower === "id" ||
				keyLower === "pos" ||
				col.label === "#" ||
				allCompactNumeric
			) {
				w = 0.65;
			} else if (allBooleanOrShort) {
				w = 0.96;
			} else {
				const effectiveLen = Math.max(
					col.label.length,
					avgLen * 0.72 + maxLen * 0.28,
				);
				w = Math.min(2.2, Math.max(0.84, 0.66 + effectiveLen * 0.085));
			}
		}

		weights[col.key] = w;
		totalWeight += w;
	}

	const basisMap: Record<string, number> = {};
	if (totalWeight <= 0) {
		const equal = columns.length > 0 ? 100 / columns.length : 100;
		for (const col of columns) basisMap[col.key] = equal;
	} else {
		for (const col of columns) {
			basisMap[col.key] = ((weights[col.key] ?? 1) / totalWeight) * 100;
		}
	}

	const minWidthPx = Math.max(300, Math.round(totalWeight * 86));
	return { basisMap, minWidthPx };
};

const resolveEffectiveTableFlow = (
	frames: WhiteboardFrame[],
	idx: number,
): EffectiveTableFlow | null => {
	const frame = frames[idx];
	if (!frame || frame.scene.kind !== "table-flow") return null;
	const scene = frame.scene;

	// Resolver deterministico: confronta sempre frames[idx] con frames[idx - 1]
	const prevFrame = idx > 0 ? frames[idx - 1] : undefined;
	let isProjectedInPlace = false;
	let projectedCols: EffectiveFlowColumn[] = [];
	let projectedRows: FlowRow[] = [];

	if (
		prevFrame &&
		prevFrame.scene.kind === "table-flow" &&
		!prevFrame.scene.outputRows &&
		scene.outputColumns &&
		scene.outputColumns.length > 0 &&
		scene.outputRows &&
		scene.outputRows.length > 0 &&
		!scene.rows.some(
			(r) =>
				r.status === "inserted" ||
				r.status === "updated" ||
				r.status === "deleted",
		) &&
		areTableFlowSnapshotsEqual(prevFrame.scene, scene)
	) {
		const colByKey = new Map(scene.columns.map((c) => [c.key, c]));
		const allColsExist = scene.outputColumns.every((k) => colByKey.has(k));
		const matchedRows = scene.rows.filter((r) => r.status === "matched");

		if (allColsExist && matchedRows.length === scene.outputRows.length) {
			const rowsMatchInOrder = scene.outputRows.every((outRow, rIdx) => {
				const srcRow = matchedRows[rIdx];
				if (!srcRow) return false;
				return scene.outputColumns!.every(
					(colKey) => srcRow.cells[colKey] === outRow[colKey],
				);
			});

			if (rowsMatchInOrder) {
				isProjectedInPlace = true;
				projectedCols = scene.outputColumns.map((colKey) => {
					const src = colByKey.get(colKey)!;
					return {
						key: src.key,
						label: src.label,
						highlight: "selected",
					};
				});
				projectedRows = matchedRows.map((srcRow) => {
					const cells: Record<string, string> = {};
					for (const colKey of scene.outputColumns!) {
						cells[colKey] = srcRow.cells[colKey] ?? "";
					}
					return {
						id: srcRow.id,
						status: "matched",
						cells,
					};
				});
			}
		}
	}

	if (isProjectedInPlace) {
		const { basisMap, minWidthPx } = computeColumnWeights(
			projectedCols,
			projectedRows,
		);
		return {
			tableName: scene.tableName,
			headerTitle: scene.outputTitle || scene.tableName,
			isProjectedResult: true,
			isColumnProjection: false,
			columns: projectedCols,
			rows: projectedRows,
			colBasisMap: basisMap,
			minWidthPx,
			showSecondaryOutput: false,
			note: scene.note,
		};
	}

	const sql = frame.commandSql ?? "";
	const isSelectStarQuery = /^\s*SELECT\s+\*\s+FROM\b/i.test(sql);
	const hasWhereClause = /\bWHERE\b/i.test(sql);

	const normalizedDataCols: EffectiveFlowColumn[] = scene.columns.map((c) => {
		if (isSelectStarQuery && hasWhereClause && c.highlight === "selected") {
			return { ...c, highlight: "filtered" };
		}
		return { ...c };
	});

	const hasSelectedCols = normalizedDataCols.some(
		(c) => c.highlight === "selected",
	);
	const hasUnselectedDataCols = normalizedDataCols.some(
		(c) => c.highlight !== "selected",
	);
	const isColumnProjection =
		!isSelectStarQuery && hasSelectedCols && hasUnselectedDataCols;

	const hasCtid = scene.rows.some((r) => Boolean(r.ctid));
	const hasInfoCol =
		hasCtid ||
		scene.rows.some(
			(r) =>
				r.status === "inserted" ||
				r.status === "updated" ||
				r.status === "deleted",
		);
	const columns: EffectiveFlowColumn[] = hasInfoCol
		? [
				{
					key: INFO_COL_KEY,
					label: hasCtid ? "INFO (interno)" : "STATO",
					isInfo: true,
					infoTooltip: hasCtid
						? "ctid (pagina, riga) è l’indirizzo fisico interno di PostgreSQL su disco: non è una colonna della tabella, ma mostra quando Postgres crea una nuova versione della riga."
						: "Stato della modifica applicata alla riga (INSERT / UPDATE / DELETE).",
				},
				...normalizedDataCols,
			]
		: normalizedDataCols;

	const { basisMap, minWidthPx } = computeColumnWeights(columns, scene.rows);
	return {
		tableName: scene.tableName,
		headerTitle: scene.tableName,
		isProjectedResult: false,
		isColumnProjection,
		columns,
		rows: scene.rows,
		colBasisMap: basisMap,
		minWidthPx,
		showSecondaryOutput: Boolean(scene.outputColumns && scene.outputRows),
		outputTitle: scene.outputTitle,
		outputColumns: scene.outputColumns,
		outputRows: scene.outputRows,
		note: scene.note,
	};
};

const mergeOrderedKeys = (
	prevKeys: string[],
	nextKeys: string[],
): { key: string; state: MagicItemState }[] => {
	const prevSet = new Set(prevKeys);
	const nextSet = new Set(nextKeys);

	const exitingBeforeAll: string[] = [];
	const exitingAfterAnchor = new Map<string, string[]>();
	let lastStayingAnchor: string | null = null;

	for (const k of prevKeys) {
		if (nextSet.has(k)) {
			lastStayingAnchor = k;
		} else if (lastStayingAnchor === null) {
			exitingBeforeAll.push(k);
		} else {
			const bucket = exitingAfterAnchor.get(lastStayingAnchor) ?? [];
			bucket.push(k);
			exitingAfterAnchor.set(lastStayingAnchor, bucket);
		}
	}

	const merged: { key: string; state: MagicItemState }[] = [];
	for (const k of exitingBeforeAll) {
		merged.push({ key: k, state: "exiting" });
	}
	for (const k of nextKeys) {
		const state: MagicItemState = prevSet.has(k) ? "staying" : "entering";
		merged.push({ key: k, state });
		if (state === "staying") {
			const followers = exitingAfterAnchor.get(k);
			if (followers) {
				for (const fk of followers) {
					merged.push({ key: fk, state: "exiting" });
				}
			}
		}
	}
	return merged;
};

const readCssSpeedScale = (): number => {
	if (typeof window === "undefined" || !whiteboardRootRef.value) return 1;
	const raw = window
		.getComputedStyle(whiteboardRootRef.value)
		.getPropertyValue("--mm-speed-scale")
		.trim();
	const parsed = Number.parseFloat(raw);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;
};

const clearMagicTimers = () => {
	if (mmCleanupTimer !== null) {
		clearTimeout(mmCleanupTimer);
		mmCleanupTimer = null;
	}
	if (mmRaf1 !== null) {
		cancelAnimationFrame(mmRaf1);
		mmRaf1 = null;
	}
	if (mmRaf2 !== null) {
		cancelAnimationFrame(mmRaf2);
		mmRaf2 = null;
	}
};

const settleTableFlow = (snapshot: EffectiveTableFlow | null) => {
	clearMagicTimers();
	mmPhase.value = "idle";
	mmActiveMeta.value = snapshot;
	if (!snapshot) {
		mmRenderCols.value = [];
		mmRenderRows.value = [];
		return;
	}
	mmRenderCols.value = snapshot.columns.map((col) => {
		const basis = snapshot.colBasisMap[col.key] ?? 100 / snapshot.columns.length;
		return {
			...col,
			state: "staying",
			basisFrom: basis,
			basisTo: basis,
		};
	});
	mmRenderRows.value = snapshot.rows.map((row) => ({
		key: row.id,
		data: row,
		state: "staying",
		pulse: null,
		pulsingCells: {},
	}));
};

const buildTimingVars = (
	kind: MagicMoveKind,
	direction: NavDirection,
	flags: {
		hasRowEntering: boolean;
		hasRowExiting: boolean;
		hasColEntering: boolean;
		hasColExiting: boolean;
	},
): MagicTimingVars => {
	const v: MagicTimingVars = { ...DEFAULT_TIMING_VARS };

	if (kind === "double") {
		const isReverseExpand =
			direction === "back" &&
			flags.hasColEntering &&
			flags.hasRowEntering &&
			!flags.hasColExiting &&
			!flags.hasRowExiting;

		if (isReverseExpand) {
			// Indietro (doppia espansione): prima colonne, poi righe (geometria prima del fade-in)
			v.colEnterExpandDelay = 0;
			v.colEnterExpandDur = 700;
			v.colEnterFadeDelay = 450;
			v.colEnterFadeDur = 450;
			v.colStayDelay = 0;
			v.colStayDur = 700;

			v.rowEnterExpandDelay = 950;
			v.rowEnterExpandDur = 650;
			v.rowEnterFadeDelay = 1400;
			v.rowEnterFadeDur = 500;
		} else {
			// Avanti (doppia trasformazione ~1900ms): righe 0->900ms, poi colonne 950->1900ms
			v.rowExitFadeDelay = 0;
			v.rowExitFadeDur = 450;
			v.rowExitCollapseDelay = 250;
			v.rowExitCollapseDur = 650;
			v.rowEnterExpandDelay = 0;
			v.rowEnterExpandDur = 650;
			v.rowEnterFadeDelay = 450;
			v.rowEnterFadeDur = 450;

			v.colExitFadeDelay = 950;
			v.colExitFadeDur = 400;
			v.colExitCollapseDelay = 1200;
			v.colExitCollapseDur = 700;
			v.colEnterExpandDelay = 1200;
			v.colEnterExpandDur = 700;
			v.colEnterFadeDelay = 1500;
			v.colEnterFadeDur = 400;
			v.colStayDelay = 1200;
			v.colStayDur = 700;
		}
		return v;
	}

	if (kind === "single-row") {
		v.rowExitFadeDelay = 0;
		v.rowExitFadeDur = 400;
		v.rowExitCollapseDelay = 300;
		v.rowExitCollapseDur = 800;
		if (flags.hasRowExiting) {
			v.rowEnterExpandDelay = 300;
			v.rowEnterExpandDur = 800;
			v.rowEnterFadeDelay = 700;
			v.rowEnterFadeDur = 400;
		} else {
			v.rowEnterExpandDelay = 0;
			v.rowEnterExpandDur = 750;
			v.rowEnterFadeDelay = 350;
			v.rowEnterFadeDur = 450;
		}
		return v;
	}

	if (kind === "single-col") {
		v.colExitFadeDelay = 0;
		v.colExitFadeDur = 400;
		v.colExitCollapseDelay = 300;
		v.colExitCollapseDur = 800;
		if (flags.hasColExiting) {
			v.colEnterExpandDelay = 300;
			v.colEnterExpandDur = 800;
			v.colEnterFadeDelay = 700;
			v.colEnterFadeDur = 400;
			v.colStayDelay = 300;
			v.colStayDur = 800;
		} else {
			v.colEnterExpandDelay = 0;
			v.colEnterExpandDur = 750;
			v.colEnterFadeDelay = 350;
			v.colEnterFadeDur = 450;
			v.colStayDelay = 0;
			v.colStayDur = 750;
		}
		return v;
	}

	return v;
};

const runTableFlowMagicMove = (
	fromSnapshot: EffectiveTableFlow,
	toSnapshot: EffectiveTableFlow,
	direction: NavDirection,
) => {
	clearMagicTimers();

	// Scarta immediatamente eventuali vecchi nodi exiting rimasti da clic rapidi
	mmRenderCols.value = mmRenderCols.value.filter((c) => c.state !== "exiting");
	mmRenderRows.value = mmRenderRows.value.filter((r) => r.state !== "exiting");

	const dirScale = direction === "back" ? 0.6 : 1;
	const speedScale = readCssSpeedScale();
	const effectiveScale = prefersReducedMotion.value
		? 0
		: speedScale * dirScale;

	if (effectiveScale <= 0) {
		settleTableFlow(toSnapshot);
		return;
	}

	const prevColKeys = fromSnapshot.columns.map((c) => c.key);
	const nextColKeys = toSnapshot.columns.map((c) => c.key);
	const prevColByKey = new Map(fromSnapshot.columns.map((c) => [c.key, c]));
	const nextColByKey = new Map(toSnapshot.columns.map((c) => [c.key, c]));

	const mergedCols = mergeOrderedKeys(prevColKeys, nextColKeys);
	const hasColEntering = mergedCols.some((c) => c.state === "entering");
	const hasColExiting = mergedCols.some((c) => c.state === "exiting");
	const hasColAxisChange = hasColEntering || hasColExiting;

	const prevRowKeys = fromSnapshot.rows.map((r) => r.id);
	const nextRowKeys = toSnapshot.rows.map((r) => r.id);
	const prevRowById = new Map(fromSnapshot.rows.map((r) => [r.id, r]));
	const nextRowById = new Map(toSnapshot.rows.map((r) => [r.id, r]));

	const mergedRows = mergeOrderedKeys(prevRowKeys, nextRowKeys);
	const hasRowEntering = mergedRows.some((r) => r.state === "entering");
	const hasRowExiting = mergedRows.some((r) => r.state === "exiting");
	const hasRowAxisChange = hasRowEntering || hasRowExiting;

	const kind: MagicMoveKind =
		hasRowAxisChange && hasColAxisChange
			? "double"
			: hasRowAxisChange
				? "single-row"
				: hasColAxisChange
					? "single-col"
					: "cell-only";

	const cleanupDelayMs =
		Math.round(BASE_DURATION_MS[kind] * effectiveScale) + CLEANUP_MARGIN_MS;

	mmTimingVars.value = buildTimingVars(kind, direction, {
		hasRowEntering,
		hasRowExiting,
		hasColEntering,
		hasColExiting,
	});
	mmActiveMeta.value = toSnapshot;

	const nextRenderCols: MagicFlowCol[] = mergedCols.map(({ key, state }) => {
		const src =
			state === "exiting"
				? prevColByKey.get(key)!
				: nextColByKey.get(key)!;
		const basisFrom =
			state === "entering" ? 0 : (fromSnapshot.colBasisMap[key] ?? 0);
		const basisTo =
			state === "exiting" ? 0 : (toSnapshot.colBasisMap[key] ?? 0);
		return {
			...src,
			state,
			basisFrom,
			basisTo,
		};
	});

	const nextRenderRows: MagicFlowRow[] = mergedRows.map(({ key, state }) => {
		const prevRow = prevRowById.get(key);
		const nextRow = nextRowById.get(key);

		if (state === "exiting" && prevRow) {
			return {
				key,
				data: prevRow,
				state: "exiting",
				pulse: null,
				pulsingCells: {},
			};
		}

		const targetRow = nextRow!;
		// Preserva valori e ctid delle colonne uscenti sulle righe staying finché sfumano
		const mergedCells: Record<string, string> = prevRow
			? { ...prevRow.cells, ...targetRow.cells }
			: { ...targetRow.cells };
		const preserveInfo =
			hasColExiting && !nextColByKey.has(INFO_COL_KEY) && prevRow;

		const mergedData: FlowRow = {
			...targetRow,
			ctid: targetRow.ctid ?? (preserveInfo ? prevRow.ctid : undefined),
			prevCtid:
				targetRow.prevCtid ??
				(preserveInfo ? prevRow.prevCtid : undefined),
			cells: mergedCells,
		};

		let pulse: MagicPulseTone | null = null;
		const pulsingCells: Record<string, MagicPulseTone> = {};

		if (state === "entering") {
			pulse =
				targetRow.status === "updated"
					? "amber"
					: targetRow.status === "deleted"
						? "red"
						: "emerald";
		} else if (prevRow) {
			if (prevRow.status !== targetRow.status) {
				if (
					targetRow.status === "matched" ||
					targetRow.status === "inserted"
				) {
					pulse = "emerald";
				} else if (targetRow.status === "updated") {
					pulse = "amber";
				} else if (targetRow.status === "deleted") {
					pulse = "red";
				}
			}

			for (const col of toSnapshot.columns) {
				if (col.isInfo) {
					if (
						prevRow.ctid !== targetRow.ctid ||
						prevRow.prevCtid !== targetRow.prevCtid
					) {
						pulsingCells[INFO_COL_KEY] =
							targetRow.status === "updated" ? "amber" : "emerald";
					}
					continue;
				}
				const hasNewDiff = Boolean(
					targetRow.changedCells?.[col.key] &&
						(prevRow.changedCells?.[col.key]?.after !==
							targetRow.changedCells?.[col.key]?.after ||
							prevRow.changedCells?.[col.key]?.before !==
								targetRow.changedCells?.[col.key]?.before),
				);
				const valChanged =
					prevRow.cells[col.key] !== targetRow.cells[col.key];
				if (hasNewDiff || valChanged) {
					pulsingCells[col.key] =
						targetRow.status === "updated" || hasNewDiff
							? "amber"
							: "emerald";
				}
			}
		}

		return {
			key,
			data: mergedData,
			state,
			pulse,
			pulsingCells,
		};
	});

	if (kind === "cell-only") {
		mmRenderCols.value = nextRenderCols;
		mmRenderRows.value = nextRenderRows;
		mmPulseCycle.value += 1;
		mmPhase.value = "active";
		mmCleanupTimer = setTimeout(() => {
			mmCleanupTimer = null;
			settleTableFlow(toSnapshot);
		}, cleanupDelayMs);
		return;
	}

	// Fase 'prepare': posiziona entering a 0fr/0% e exiting allo stato di partenza senza transizione
	mmPhase.value = "prepare";
	mmRenderCols.value = nextRenderCols;
	mmRenderRows.value = nextRenderRows;

	// nextTick + doppio requestAnimationFrame per garantire il paint iniziale prima della transizione
	nextTick(() => {
		mmRaf1 = requestAnimationFrame(() => {
			mmRaf1 = null;
			mmRaf2 = requestAnimationFrame(() => {
				mmRaf2 = null;
				mmPulseCycle.value += 1;
				mmPhase.value = "active";
				mmCleanupTimer = setTimeout(() => {
					mmCleanupTimer = null;
					settleTableFlow(toSnapshot);
				}, cleanupDelayMs);
			});
		});
	});
};

const mmTableInlineStyle = computed<Record<string, string>>(() => {
	const v = mmTimingVars.value;
	const minWidth = mmActiveMeta.value?.minWidthPx ?? 320;
	return {
		minWidth: `${minWidth}px`,
		"--mm-dir-scale": navDirection.value === "back" ? "0.6" : "1",
		"--mm-row-exit-fade-delay": `${v.rowExitFadeDelay}ms`,
		"--mm-row-exit-fade-dur": `${v.rowExitFadeDur}ms`,
		"--mm-row-exit-collapse-delay": `${v.rowExitCollapseDelay}ms`,
		"--mm-row-exit-collapse-dur": `${v.rowExitCollapseDur}ms`,
		"--mm-row-enter-expand-delay": `${v.rowEnterExpandDelay}ms`,
		"--mm-row-enter-expand-dur": `${v.rowEnterExpandDur}ms`,
		"--mm-row-enter-fade-delay": `${v.rowEnterFadeDelay}ms`,
		"--mm-row-enter-fade-dur": `${v.rowEnterFadeDur}ms`,
		"--mm-col-exit-fade-delay": `${v.colExitFadeDelay}ms`,
		"--mm-col-exit-fade-dur": `${v.colExitFadeDur}ms`,
		"--mm-col-exit-collapse-delay": `${v.colExitCollapseDelay}ms`,
		"--mm-col-exit-collapse-dur": `${v.colExitCollapseDur}ms`,
		"--mm-col-enter-expand-delay": `${v.colEnterExpandDelay}ms`,
		"--mm-col-enter-expand-dur": `${v.colEnterExpandDur}ms`,
		"--mm-col-enter-fade-delay": `${v.colEnterFadeDelay}ms`,
		"--mm-col-enter-fade-dur": `${v.colEnterFadeDur}ms`,
		"--mm-col-stay-delay": `${v.colStayDelay}ms`,
		"--mm-col-stay-dur": `${v.colStayDur}ms`,
	};
});

const getColSlotStyle = (col: MagicFlowCol) => {
	const basis = mmPhase.value === "prepare" ? col.basisFrom : col.basisTo;
	return {
		flexBasis: `${basis.toFixed(3)}%`,
	};
};

const getColSlotClass = (col: MagicFlowCol) => {
	if (col.state === "exiting") {
		return mmPhase.value === "active"
			? "mm-col-exiting mm-col-collapsed"
			: "mm-col-exiting mm-col-expanded";
	}
	if (col.state === "entering") {
		return mmPhase.value === "prepare"
			? "mm-col-entering mm-col-collapsed"
			: "mm-col-entering mm-col-expanded";
	}
	return "mm-col-staying mm-col-expanded";
};

const getRowShellClass = (row: MagicFlowRow) => {
	if (row.state === "exiting") {
		return mmPhase.value === "active"
			? "mm-row-exiting mm-row-collapsed"
			: "mm-row-exiting mm-row-expanded";
	}
	if (row.state === "entering") {
		return mmPhase.value === "prepare"
			? "mm-row-entering mm-row-collapsed"
			: "mm-row-entering mm-row-expanded";
	}
	return "mm-row-staying mm-row-expanded";
};

const getRowPulseClass = (row: MagicFlowRow) => {
	if (mmPhase.value !== "active" || !row.pulse) return "";
	if (row.pulse === "amber") return "mm-pulse-amber";
	if (row.pulse === "red") return "mm-pulse-red";
	return "mm-pulse-emerald";
};

const getCellPulseClass = (row: MagicFlowRow, colKey: string) => {
	if (mmPhase.value !== "active") return "";
	const tone = row.pulsingCells[colKey];
	if (!tone) return "";
	if (tone === "amber") return "mm-cell-pulse-amber";
	if (tone === "red") return "mm-cell-pulse-red";
	return "mm-cell-pulse-emerald";
};

const getColHeaderClass = (col: MagicFlowCol) => {
	if (col.isInfo) {
		return "text-gray-400 dark:text-gray-500";
	}
	if (col.highlight === "filtered") {
		return "bg-violet-50/75 dark:bg-violet-950/35 text-violet-700 dark:text-violet-300 shadow-[inset_0_-2px_0_rgba(139,92,246,0.72)] dark:shadow-[inset_0_-2px_0_rgba(167,139,250,0.75)]";
	}
	if (col.highlight === "selected" || col.highlight === "added") {
		return "bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_-2px_0_rgba(16,185,129,0.7)] dark:shadow-[inset_0_-2px_0_rgba(52,211,153,0.7)]";
	}
	if (col.highlight === "dimmed") {
		return "text-gray-400/80 dark:text-slate-500";
	}
	return "text-gray-500 dark:text-gray-400";
};

const getCellBgClass = (row: FlowRow, col: MagicFlowCol) => {
	if (col.isInfo || col.highlight === "filtered") return "";
	if (col.highlight === "added") {
		return "bg-emerald-100/70 dark:bg-emerald-500/20 font-semibold text-emerald-900 dark:text-emerald-100";
	}
	if (
		mmActiveMeta.value?.isColumnProjection &&
		row.status === "matched" &&
		col.highlight === "selected"
	) {
		return "bg-emerald-200/55 dark:bg-emerald-400/20 font-semibold text-emerald-950 dark:text-emerald-50";
	}
	return "";
};

const sceneRenderKey = computed(() => {
	const frame = currentFrame.value;
	if (!frame) return `empty:${conceptGeneration.value}`;
	if (frame.scene.kind === "table-flow") {
		return `table-flow:${conceptGeneration.value}:${frame.scene.tableName}`;
	}
	if (frame.scene.kind === "groupby-motion") {
		return `groupby-motion:${conceptGeneration.value}`;
	}
	if (frame.scene.kind === "execution-pipeline") {
		return `execution-pipeline:${conceptGeneration.value}`;
	}
	return `scene:${conceptGeneration.value}:${frame.scene.kind}:${safeFrameIndex.value}`;
});

const sceneTransitionName = computed(() => {
	if (prefersReducedMotion.value) return "wb-none";
	return navDirection.value === "back" ? "wb-slide-back" : "wb-slide-forward";
});

const secondaryOutputKey = computed(() => {
	const meta = mmActiveMeta.value;
	if (!meta || !meta.showSecondaryOutput) return "none";
	return `out:${conceptGeneration.value}:${safeFrameIndex.value}`;
});

// --- LOGICA ARCHI SVG PER SCENA 'relation-graph' ---
interface ComputedGraphEdge {
	edge: RelationGraphEdge;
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
	isReverseFlow: boolean;
	dimmed: boolean;
}

interface UniquePkPort {
	key: string;
	x: number;
	y: number;
	cardX: number;
	cardY: number;
	state: RelationGraphEdgeState;
	dimmed: boolean;
}

const graphContainerRef = ref<HTMLElement | null>(null);
const computedEdges = ref<ComputedGraphEdge[]>([]);
const uniquePkPorts = ref<UniquePkPort[]>([]);

// --- LOGICA ARCHI SVG PER SCENA 'join-match' ---
interface ComputedJoinMatchEdge {
	edge: JoinMatchEdge;
	d: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
}

interface ComputedJoinNullStub {
	indicator: JoinMatchNullIndicator;
	d: string;
	portX: number;
	portY: number;
	pillX: number;
	pillY: number;
}

const joinStageRef = ref<HTMLElement | null>(null);
const computedJoinEdges = ref<ComputedJoinMatchEdge[]>([]);
const computedJoinNullStubs = ref<ComputedJoinNullStub[]>([]);

const prefersReducedMotion = ref(false);
let resizeObserver: ResizeObserver | null = null;
let joinResizeObserver: ResizeObserver | null = null;
let rafId: number | null = null;
let joinRafId: number | null = null;
let reducedMotionQuery: MediaQueryList | null = null;

const updateReducedMotion = () => {
	prefersReducedMotion.value = Boolean(reducedMotionQuery?.matches);
	if (prefersReducedMotion.value) {
		revealObserver?.disconnect();
		revealObserver = null;
		revealState.value = "revealed";
		if (mmPhase.value !== "idle") {
			settleTableFlow(mmActiveMeta.value);
		}
	}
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

const graphSpotlightInfo = computed(() => {
	const frame = currentFrame.value;
	if (!frame || frame.scene.kind !== "relation-graph") {
		return {
			active: false,
			activeEdgeIds: new Set<string>(),
			activeTableIds: new Set<string>(),
		};
	}

	const edges = frame.scene.edges;
	const blockedEdges = edges.filter((e) => e.state === "blocked");
	if (blockedEdges.length > 0) {
		const activeEdgeIds = new Set(blockedEdges.map((e) => e.id));
		const activeTableIds = new Set<string>();
		for (const e of blockedEdges) {
			activeTableIds.add(e.fromTableId);
			activeTableIds.add(e.toTableId);
		}
		return { active: true, activeEdgeIds, activeTableIds };
	}

	const propEdges = edges.filter(
		(e) =>
			e.state === "cascade" ||
			e.state === "set-null" ||
			e.state === "set-default",
	);
	if (propEdges.length > 0 && propEdges.length < edges.length) {
		const activeEdgeIds = new Set(propEdges.map((e) => e.id));
		const activeTableIds = new Set<string>();
		for (const e of propEdges) {
			activeTableIds.add(e.fromTableId);
			activeTableIds.add(e.toTableId);
		}
		return { active: true, activeEdgeIds, activeTableIds };
	}

	return {
		active: false,
		activeEdgeIds: new Set<string>(),
		activeTableIds: new Set<string>(),
	};
});

const isGraphTableDimmed = (tableId: string): boolean => {
	if (!graphSpotlightInfo.value.active) return false;
	return !graphSpotlightInfo.value.activeTableIds.has(tableId);
};

const computeGraphPaths = () => {
	const frame = currentFrame.value;
	const container = graphContainerRef.value;
	if (!frame || frame.scene.kind !== "relation-graph" || !container) {
		computedEdges.value = [];
		uniquePkPorts.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedEdges.value = [];
		uniquePkPorts.value = [];
		return;
	}

	const edges = frame.scene.edges;
	const isJunction = frame.scene.layout === "junction";
	const spotlight = graphSpotlightInfo.value;

	const incomingByTarget = new Map<string, string[]>();
	for (const edge of edges) {
		const targetKey = `${edge.toTableId}:${edge.toColKey}`;
		const list = incomingByTarget.get(targetKey) ?? [];
		list.push(edge.id);
		incomingByTarget.set(targetKey, list);
	}

	const nextEdges: ComputedGraphEdge[] = [];
	const pkPortMap = new Map<string, UniquePkPort>();

	for (const edge of edges) {
		const fromCard = container.querySelector<HTMLElement>(
			`[data-cw-table="${edge.fromTableId}"]`,
		);
		const toCard = container.querySelector<HTMLElement>(
			`[data-cw-table="${edge.toTableId}"]`,
		);
		if (!fromCard || !toCard) continue;

		const sRect = fromCard.getBoundingClientRect();
		const tRect = toCard.getBoundingClientRect();
		const dimmed =
			spotlight.active && !spotlight.activeEdgeIds.has(edge.id);

		const isReverseFlow =
			edge.state === "cascade" ||
			edge.state === "set-null" ||
			edge.state === "set-default";

		const targetKey = `${edge.toTableId}:${edge.toColKey}`;

		if (isJunction) {
			// Piramide rovesciata M:N: Tabella Ponte sotto -> Entità A (alto-sx) & Entità B (alto-dx)
			const toIsLeft =
				tRect.left + tRect.width / 2 < sRect.left + sRect.width / 2;

			const portX1 =
				sRect.left - cRect.left + sRect.width * (toIsLeft ? 0.28 : 0.72);
			const portY1 = sRect.top - cRect.top;

			const portX2 = tRect.left - cRect.left + tRect.width * 0.5;
			const portY2 = tRect.bottom - cRect.top;

			// Ferma la linea 6px prima dei port dot così le punte non toccano mai il pallino
			const pathY1 = portY1 - 6;
			const pathY2 = portY2 + 6;
			const cy = (pathY1 + pathY2) / 2;

			const forwardPath = `M ${portX1} ${pathY1} C ${portX1} ${cy}, ${portX2} ${cy}, ${portX2} ${pathY2}`;
			const reversePath = `M ${portX2} ${pathY2} C ${portX2} ${cy}, ${portX1} ${cy}, ${portX1} ${pathY1}`;
			const pt = evalCubicBezier(
				portX1,
				pathY1,
				portX1,
				cy,
				portX2,
				cy,
				portX2,
				pathY2,
				0.5,
			);

			nextEdges.push({
				edge,
				d: forwardPath,
				flowPath: isReverseFlow ? reversePath : forwardPath,
				portX1,
				portY1,
				portX2,
				portY2,
				labelX: pt.x,
				labelY: pt.y,
				fkCardX: portX1 + (toIsLeft ? -16 : 16),
				fkCardY: portY1 - 14,
				isReverseFlow,
				dimmed,
			});

			if (!pkPortMap.has(targetKey)) {
				pkPortMap.set(targetKey, {
					key: targetKey,
					x: portX2,
					y: portY2,
					cardX: portX2 + (toIsLeft ? -16 : 16),
					cardY: portY2 + 14,
					state: edge.state ?? "normal",
					dimmed,
				});
			}
			continue;
		}

		// Layout parent-children con corridoio orizzontale garantito (136px)
		const fromHeader = fromCard.querySelector<HTMLElement>(
			`[data-cw-anchor="${edge.fromTableId}:${edge.fromColKey}"]`,
		);
		const toHeader = toCard.querySelector<HTMLElement>(
			`[data-cw-anchor="${edge.toTableId}:${edge.toColKey}"]`,
		);

		const isFromRight = sRect.left > tRect.left + 8;
		const portX1 = isFromRight
			? sRect.left - cRect.left
			: sRect.right - cRect.left;
		const portX2 = isFromRight
			? tRect.right - cRect.left
			: tRect.left - cRect.left;

		const portY1 = fromHeader
			? fromHeader.getBoundingClientRect().top +
				fromHeader.getBoundingClientRect().height / 2 -
				cRect.top
			: sRect.top + sRect.height / 2 - cRect.top;

		const baseY2 = toHeader
			? toHeader.getBoundingClientRect().top +
				toHeader.getBoundingClientRect().height / 2 -
				cRect.top
			: tRect.top + tRect.height / 2 - cRect.top;

		const incomingList = incomingByTarget.get(targetKey) ?? [edge.id];
		const targetIdx = Math.max(incomingList.indexOf(edge.id), 0);
		const targetCount = incomingList.length;
		// Offset simmetrici -5px, 0, +5px sul punto di arrivo
		const spreadOffset =
			targetCount > 1 ? (targetIdx - (targetCount - 1) / 2) * 5 : 0;
		const arriveY2 = Math.min(
			Math.max(baseY2 + spreadOffset, tRect.top - cRect.top + 10),
			tRect.bottom - cRect.top - 10,
		);

		const dir = portX2 >= portX1 ? 1 : -1;
		// Ferma la curva 6px prima di entrambi i port dot
		const pathX1 = portX1 + dir * 6;
		const pathX2 = portX2 - dir * 6;

		const dx = Math.max(Math.abs(pathX2 - pathX1) * 0.45, 32);
		const cx1 = pathX1 + dir * dx;
		const cx2 = pathX2 - dir * dx;

		const forwardPath = `M ${pathX1} ${portY1} C ${cx1} ${portY1}, ${cx2} ${arriveY2}, ${pathX2} ${arriveY2}`;
		const reversePath = `M ${pathX2} ${arriveY2} C ${cx2} ${arriveY2}, ${cx1} ${portY1}, ${pathX1} ${portY1}`;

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

		nextEdges.push({
			edge,
			d: forwardPath,
			flowPath: isReverseFlow ? reversePath : forwardPath,
			portX1,
			portY1,
			portX2,
			portY2: baseY2,
			labelX: pt.x,
			labelY: pt.y,
			fkCardX: portX1 + dir * 16,
			fkCardY: portY1 - 14,
			isReverseFlow,
			dimmed,
		});

		const existingPk = pkPortMap.get(targetKey);
		const edgeState = edge.state ?? "normal";
		if (!existingPk || (!dimmed && existingPk.dimmed)) {
			pkPortMap.set(targetKey, {
				key: targetKey,
				x: portX2,
				y: baseY2,
				cardX: portX2 - dir * 16,
				cardY: baseY2 - 16,
				state: edgeState,
				dimmed,
			});
		}
	}

	computedEdges.value = nextEdges;
	uniquePkPorts.value = Array.from(pkPortMap.values());
};

const scheduleComputePaths = () => {
	nextTick(() => {
		if (rafId !== null) cancelAnimationFrame(rafId);
		rafId = requestAnimationFrame(() => {
			rafId = null;
			computeGraphPaths();
		});
	});
	scheduleComputeJoinPaths();
};

const computeJoinMatchPaths = () => {
	const frame = currentFrame.value;
	const container = joinStageRef.value;
	if (!frame || frame.scene.kind !== "join-match" || !container) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const cRect = container.getBoundingClientRect();
	if (cRect.width === 0 || cRect.height === 0) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const leftCard = container.querySelector<HTMLElement>(
		'[data-cw-join-card="left"]',
	);
	const rightCard = container.querySelector<HTMLElement>(
		'[data-cw-join-card="right"]',
	);
	if (!leftCard || !rightCard) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const lCardRect = leftCard.getBoundingClientRect();
	const rCardRect = rightCard.getBoundingClientRect();
	if (rCardRect.left <= lCardRect.right + 20) {
		computedJoinEdges.value = [];
		computedJoinNullStubs.value = [];
		return;
	}

	const portXLeft = lCardRect.right - cRect.left;
	const portXRight = rCardRect.left - cRect.left;
	const corridorMidX = (portXLeft + portXRight) / 2;

	const edges = frame.scene.edges;
	const outByLeft = new Map<string, string[]>();
	const inByRight = new Map<string, string[]>();
	for (const e of edges) {
		const ll = outByLeft.get(e.leftRowId) ?? [];
		ll.push(e.id);
		outByLeft.set(e.leftRowId, ll);

		const rl = inByRight.get(e.rightRowId) ?? [];
		rl.push(e.id);
		inByRight.set(e.rightRowId, rl);
	}

	const nextEdges: ComputedJoinMatchEdge[] = [];
	for (const edge of edges) {
		const lRow = container.querySelector<HTMLElement>(
			`[data-cw-join-row="left:${edge.leftRowId}"]`,
		);
		const rRow = container.querySelector<HTMLElement>(
			`[data-cw-join-row="right:${edge.rightRowId}"]`,
		);
		if (!lRow || !rRow) continue;

		const lRect = lRow.getBoundingClientRect();
		const rRect = rRow.getBoundingClientRect();

		const baseY1 = lRect.top + lRect.height / 2 - cRect.top;
		const baseY2 = rRect.top + rRect.height / 2 - cRect.top;

		const ll = outByLeft.get(edge.leftRowId) ?? [edge.id];
		const lPos = Math.max(ll.indexOf(edge.id), 0);
		const lSpread =
			ll.length > 1 ? (lPos - (ll.length - 1) / 2) * 4 : 0;

		const rl = inByRight.get(edge.rightRowId) ?? [edge.id];
		const rPos = Math.max(rl.indexOf(edge.id), 0);
		const rSpread =
			rl.length > 1 ? (rPos - (rl.length - 1) / 2) * 4 : 0;

		const pathX1 = portXLeft + 6;
		const pathX2 = portXRight - 6;
		const dx = Math.max((pathX2 - pathX1) * 0.45, 24);
		const y1 = baseY1 + lSpread;
		const y2 = baseY2 + rSpread;

		nextEdges.push({
			edge,
			d: `M ${pathX1} ${y1} C ${pathX1 + dx} ${y1}, ${pathX2 - dx} ${y2}, ${pathX2} ${y2}`,
			portX1: portXLeft,
			portY1: baseY1,
			portX2: portXRight,
			portY2: baseY2,
		});
	}

	const nextStubs: ComputedJoinNullStub[] = [];
	for (const ind of frame.scene.nullIndicators ?? []) {
		const rowEl = container.querySelector<HTMLElement>(
			`[data-cw-join-row="${ind.side}:${ind.rowId}"]`,
		);
		if (!rowEl) continue;
		const rRect = rowEl.getBoundingClientRect();
		const y = rRect.top + rRect.height / 2 - cRect.top;

		if (ind.side === "left") {
			const startX = portXLeft + 6;
			const endX = Math.max(startX + 12, corridorMidX - 28);
			nextStubs.push({
				indicator: ind,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXLeft,
				portY: y,
				pillX: corridorMidX + 8,
				pillY: y,
			});
		} else {
			const startX = portXRight - 6;
			const endX = Math.min(startX - 12, corridorMidX + 28);
			nextStubs.push({
				indicator: ind,
				d: `M ${startX} ${y} L ${endX} ${y}`,
				portX: portXRight,
				portY: y,
				pillX: corridorMidX - 8,
				pillY: y,
			});
		}
	}

	computedJoinEdges.value = nextEdges;
	computedJoinNullStubs.value = nextStubs;
};

const scheduleComputeJoinPaths = () => {
	nextTick(() => {
		if (joinRafId !== null) cancelAnimationFrame(joinRafId);
		joinRafId = requestAnimationFrame(() => {
			joinRafId = null;
			computeJoinMatchPaths();
		});
	});
};

watch(graphContainerRef, (el) => {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		resizeObserver = new ResizeObserver(() => {
			scheduleComputePaths();
		});
		resizeObserver.observe(el);
		scheduleComputePaths();
	}
});

watch(joinStageRef, (el) => {
	joinResizeObserver?.disconnect();
	joinResizeObserver = null;
	if (el && typeof ResizeObserver !== "undefined") {
		joinResizeObserver = new ResizeObserver(() => {
			scheduleComputeJoinPaths();
		});
		joinResizeObserver.observe(el);
		scheduleComputeJoinPaths();
	}
});

let lastFramesRef: WhiteboardFrame[] | null = null;
let lastFrameIdx = -1;
let lastSettledTableFlow: EffectiveTableFlow | null = null;

watch(
	() => [props.frames, safeFrameIndex.value] as const,
	([newFrames, newIdx]) => {
		const isConceptSwitch =
			lastFramesRef !== null && lastFramesRef !== newFrames;
		const isInitial = lastFramesRef === null;
		const nextResolved = resolveEffectiveTableFlow(newFrames, newIdx);

		if (
			isConceptSwitch ||
			newFrames[newIdx]?.scene.kind !== "groupby-motion"
		) {
			isMotionFlipActive.value = false;
		}

		if (isInitial) {
			navDirection.value = "forward";
			settleTableFlow(nextResolved);
		} else if (isConceptSwitch) {
			conceptGeneration.value += 1;
			navDirection.value = "forward";
			settleTableFlow(nextResolved);
		} else if (newIdx !== lastFrameIdx) {
			const dir: NavDirection = newIdx < lastFrameIdx ? "back" : "forward";
			navDirection.value = dir;
			if (
				lastSettledTableFlow &&
				nextResolved &&
				lastSettledTableFlow.tableName === nextResolved.tableName
			) {
				runTableFlowMagicMove(lastSettledTableFlow, nextResolved, dir);
			} else {
				settleTableFlow(nextResolved);
			}
		} else {
			settleTableFlow(nextResolved);
		}

		lastFramesRef = newFrames;
		lastFrameIdx = newIdx;
		lastSettledTableFlow = nextResolved;
		scheduleComputePaths();
	},
	{ immediate: true },
);

onMounted(() => {
	if (
		typeof window === "undefined" ||
		typeof IntersectionObserver === "undefined" ||
		prefersReducedMotion.value ||
		!whiteboardRootRef.value
	) {
		revealState.value = "ready";
		return;
	}

	const el = whiteboardRootRef.value;
	revealState.value = "pending";

	const triggerReveal = () => {
		revealObserver?.disconnect();
		revealObserver = null;
		if (revealRafId !== null) cancelAnimationFrame(revealRafId);
		revealRafId = requestAnimationFrame(() => {
			revealRafId = null;
			revealState.value = "revealed";
		});
	};

	revealObserver = new IntersectionObserver(
		(entries) => {
			const visible = entries.some(
				(entry) =>
					entry.isIntersecting ||
					entry.boundingClientRect.top < window.innerHeight,
			);
			if (visible) {
				triggerReveal();
			}
		},
		{ threshold: 0.08, rootMargin: "0px 0px -16px 0px" },
	);
	revealObserver.observe(el);
});

onBeforeUnmount(() => {
	clearMagicTimers();
	revealObserver?.disconnect();
	revealObserver = null;
	if (revealRafId !== null) {
		cancelAnimationFrame(revealRafId);
		revealRafId = null;
	}
	resizeObserver?.disconnect();
	resizeObserver = null;
	joinResizeObserver?.disconnect();
	joinResizeObserver = null;
	reducedMotionQuery?.removeEventListener?.("change", updateReducedMotion);
	if (rafId !== null) {
		cancelAnimationFrame(rafId);
		rafId = null;
	}
	if (joinRafId !== null) {
		cancelAnimationFrame(joinRafId);
		joinRafId = null;
	}
});

const getJoinMatchRowClass = (status?: JoinMatchRow["status"]) => {
	switch (status) {
		case "matched":
			return "bg-emerald-50/85 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100 font-semibold";
		case "preserved-null":
			return "bg-sky-50/95 dark:bg-sky-950/45 text-sky-900 dark:text-sky-100 font-semibold";
		case "cross":
			return "bg-purple-50/85 dark:bg-purple-950/35 text-purple-950 dark:text-purple-100 font-semibold";
		case "excluded":
			return "opacity-40 text-gray-500 dark:text-gray-500 bg-gray-50/70 dark:bg-gray-900/50";
		default:
			return "text-gray-700 dark:text-gray-300";
	}
};

const uniqueJoinLeftPorts = computed(() => {
	const map = new Map<string, { x: number; y: number; state: string }>();
	for (const item of computedJoinEdges.value) {
		if (!map.has(item.edge.leftRowId)) {
			map.set(item.edge.leftRowId, {
				x: item.portX1,
				y: item.portY1,
				state: item.edge.state ?? "matched",
			});
		}
	}
	return Array.from(map.entries());
});

const uniqueJoinRightPorts = computed(() => {
	const map = new Map<string, { x: number; y: number; state: string }>();
	for (const item of computedJoinEdges.value) {
		if (!map.has(item.edge.rightRowId)) {
			map.set(item.edge.rightRowId, {
				x: item.portX2,
				y: item.portY2,
				state: item.edge.state ?? "matched",
			});
		}
	}
	return Array.from(map.entries());
});

const getGraphTablesByPosition = (
	tables: RelationGraphTable[],
	pos: RelationGraphTable["position"],
) => tables.filter((t) => t.position === pos);

const getGraphRowClass = (status: RelationGraphRow["status"]) => {
	switch (status) {
		case "highlight":
			return "bg-emerald-50/85 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 font-semibold";
		case "updated":
			return "bg-sky-50/90 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100";
		case "deleted":
			return "bg-red-50/85 dark:bg-red-950/40 text-red-700 dark:text-red-300 opacity-80 line-through";
		case "blocked":
			return "bg-red-50/90 dark:bg-red-950/50 text-red-800 dark:text-red-200 font-semibold";
		default:
			return "text-gray-700 dark:text-gray-300";
	}
};

const getEdgeStrokeClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "stroke-emerald-500 dark:stroke-emerald-400";
		case "blocked":
			return "stroke-red-500 dark:stroke-red-400";
		case "cascade":
			return "stroke-rose-500 dark:stroke-rose-400";
		case "set-null":
			return "stroke-sky-500 dark:stroke-sky-400";
		default:
			return "stroke-slate-300 dark:stroke-slate-600";
	}
};

const getEdgeDotClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "fill-emerald-500 dark:fill-emerald-400";
		case "blocked":
			return "fill-red-500 dark:fill-red-400";
		case "cascade":
			return "fill-rose-500 dark:fill-rose-400";
		case "set-null":
			return "fill-sky-500 dark:fill-sky-400";
		default:
			return "fill-slate-400 dark:fill-slate-500";
	}
};

const getEdgeMarkerId = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
			return "cw-arrow-active";
		case "blocked":
			return "cw-arrow-blocked";
		case "cascade":
			return "cw-arrow-cascade";
		case "set-null":
			return "cw-arrow-set-null";
		case "set-default":
			return "cw-arrow-set-default";
		default:
			return "cw-arrow-normal";
	}
};

const getEdgePillClass = (state?: RelationGraphEdgeState) => {
	switch (state) {
		case "active":
		case "set-default":
			return "bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700";
		case "blocked":
			return "bg-red-50 dark:bg-red-950/90 text-red-700 dark:text-red-300 border-red-400 dark:border-red-700";
		case "cascade":
			return "bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700";
		case "set-null":
			return "bg-sky-50 dark:bg-sky-950/90 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700";
		default:
			return "bg-white dark:bg-gray-900 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800";
	}
};
</script>

<template>
	<div
		v-if="currentFrame"
		ref="whiteboardRootRef"
		class="cw-whiteboard-root shrink-0 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950 transition-colors duration-300"
		:class="[
			isMotionFlipActive ? 'overflow-visible' : 'overflow-hidden',
			revealState === 'pending'
				? 'cw-reveal-pending'
				: revealState === 'revealed'
					? 'cw-reveal-enter'
					: '',
		]"
	>
		<!-- Header Lavagna -->
		<div
			class="px-4 py-2.5 rounded-t-xl border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 flex items-center justify-between gap-2 flex-wrap"
		>
			<span
				class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 transition-colors duration-300"
			>
				{{ currentFrame.badge }}
			</span>
			<span
				class="text-[11px] font-mono text-gray-400 dark:text-gray-500"
			>
				Passaggio {{ safeFrameIndex + 1 }} di {{ frames.length }}
			</span>
		</div>

		<!-- Area Lavagna Puntinata -->
		<div
			class="p-5 space-y-4 min-h-[220px] flex flex-col justify-between bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
		>
			<div class="space-y-4">
				<!-- Comando SQL reale dello step (resta stabile se identico tra step) -->
				<Transition
					:name="prefersReducedMotion ? 'wb-none' : 'wb-cmd-fade'"
					mode="out-in"
				>
					<div
						v-if="currentFrame.commandSql"
						:key="currentFrame.commandSql"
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
				</Transition>

				<Transition
					:name="sceneTransitionName"
					mode="out-in"
					@after-enter="scheduleComputePaths"
				>
					<div :key="sceneRenderKey" class="space-y-4">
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

					<!-- SCENA 3: FLUSSO TABELLA (SELECT / FILTER / DML DIFF — KEYNOTE MAGIC MOVE) -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'table-flow' &&
							mmActiveMeta
						"
						class="space-y-3"
					>
						<div
							class="rounded-xl border bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-colors duration-500"
							:class="
								mmActiveMeta.isProjectedResult
									? 'border-emerald-300/90 dark:border-emerald-800/80'
									: 'border-gray-200 dark:border-gray-800'
							"
						>
							<div
								class="px-3.5 py-2 border-b flex items-center justify-between gap-2 transition-colors duration-500"
								:class="
									mmActiveMeta.isProjectedResult
										? 'bg-emerald-50/85 dark:bg-emerald-950/45 border-emerald-200/80 dark:border-emerald-800/60'
										: 'bg-gray-100/80 dark:bg-gray-800/70 border-gray-200 dark:border-gray-800'
								"
							>
								<span
									class="inline-flex items-center gap-1.5 font-mono text-xs font-bold transition-colors duration-500"
									:class="
										mmActiveMeta.isProjectedResult
											? 'text-emerald-700 dark:text-emerald-300'
											: 'text-gray-800 dark:text-gray-100'
									"
								>
									<Sparkles
										v-if="mmActiveMeta.isProjectedResult"
										:size="13"
										class="text-emerald-500 shrink-0"
									/>
									<Table
										v-else
										:size="13"
										class="text-emerald-500 shrink-0"
									/>
									<span>{{ mmActiveMeta.headerTitle }}</span>
								</span>
								<span
									class="font-mono text-[10px] shrink-0 transition-colors duration-500"
									:class="
										mmActiveMeta.isProjectedResult
											? 'text-emerald-600/90 dark:text-emerald-400/90'
											: 'text-gray-500 dark:text-gray-400'
									"
								>
									{{ mmActiveMeta.rows.length }}
									{{
										mmActiveMeta.rows.length === 1
											? "riga"
											: "righe"
									}}
								</span>
							</div>

							<div class="overflow-x-auto">
								<div
									class="mm-table w-full font-mono text-xs"
									:class="[
										mmPhase === 'prepare'
											? 'mm-phase-prepare'
											: mmPhase === 'active'
												? 'mm-phase-active'
												: 'mm-phase-idle',
									]"
									:style="mmTableInlineStyle"
									role="table"
									:aria-label="mmActiveMeta.headerTitle"
								>
									<!-- Header Flex -->
									<div
										class="mm-thead flex w-full border-l-[3px] border-l-transparent border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900"
										role="rowgroup"
									>
										<div
											v-for="col in mmRenderCols"
											:key="col.key"
											role="columnheader"
											class="mm-col-slot"
											:class="[
												getColSlotClass(col),
												getColHeaderClass(col),
											]"
											:style="getColSlotStyle(col)"
										>
											<div
												class="mm-col-inner px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5"
												:title="col.infoTooltip"
											>
												<span
													v-if="
														col.highlight ===
														'filtered'
													"
													class="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400 shrink-0"
												/>
												<span
													class="truncate"
													:class="
														col.isInfo &&
														col.infoTooltip
															? 'underline decoration-dotted underline-offset-2 cursor-help'
															: ''
													"
													>{{ col.label }}</span
												>
												<span
													v-if="
														col.highlight ===
														'filtered'
													"
													class="px-1 py-0.2 rounded text-[8px] font-bold tracking-normal bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 shrink-0"
												>
													WHERE
												</span>
												<span
													v-else-if="
														col.highlight ===
														'added'
													"
													class="text-[9px] shrink-0"
													>+</span
												>
											</div>
										</div>
									</div>

									<!-- Body Grid/Flex -->
									<div class="mm-tbody" role="rowgroup">
										<div
											v-for="row in mmRenderRows"
											:key="row.key"
											role="row"
											class="mm-row-shell"
											:class="getRowShellClass(row)"
										>
											<div class="mm-row-clip">
												<div
													class="mm-row-content flex w-full items-stretch border-l-[3px] border-b"
													:class="[
														getFlowRowClass(
															row.data.status,
														),
														getRowPulseClass(row),
													]"
													:data-pulse-cycle="
														mmPulseCycle
													"
												>
													<div
														v-for="col in mmRenderCols"
														:key="col.key"
														role="cell"
														class="mm-col-slot"
														:class="[
															getColSlotClass(
																col,
															),
															getCellBgClass(
																row.data,
																col,
															),
															getCellPulseClass(
																row,
																col.key,
															),
														]"
														:style="
															getColSlotStyle(col)
														"
													>
														<!-- Colonna sintetica Info (ctid + badge DML) -->
														<div
															v-if="col.isInfo"
															class="mm-col-inner px-3 py-2 text-[10px] h-full flex flex-col justify-center gap-0.5"
														>
															<span
																v-if="
																	row.data
																		.status ===
																	'inserted'
																"
																class="w-fit px-1.5 py-0.5 rounded font-bold bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
															>
																+ INSERTED
															</span>
															<span
																v-else-if="
																	row.data
																		.status ===
																	'updated'
																"
																class="w-fit px-1.5 py-0.5 rounded font-bold bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
															>
																~ UPDATED
															</span>
															<span
																v-else-if="
																	row.data
																		.status ===
																	'deleted'
																"
																class="w-fit px-1.5 py-0.5 rounded font-bold bg-red-200/80 dark:bg-red-900 text-red-800 dark:text-red-200 no-underline"
															>
																- DELETED
															</span>
															<span
																v-if="
																	row.data
																		.prevCtid &&
																	row.data
																		.ctid
																"
																class="text-[9px] text-amber-600 dark:text-amber-400"
															>
																ctid
																{{
																	row.data
																		.prevCtid
																}}
																→
																{{
																	row.data
																		.ctid
																}}
															</span>
															<span
																v-else-if="
																	row.data
																		.ctid
																"
																class="text-[9px]"
																:class="
																	row.data
																		.status ===
																	'matched'
																		? 'text-emerald-700/75 dark:text-emerald-300/75'
																		: 'text-gray-400 dark:text-gray-500'
																"
															>
																ctid
																{{
																	row.data
																		.ctid
																}}
															</span>
														</div>

														<!-- Cella dati -->
														<div
															v-else
															class="mm-col-inner px-3 py-2 h-full flex items-center"
														>
															<span
																class="inline-flex items-center min-w-0 truncate transition-opacity duration-500"
																:class="
																	col.highlight ===
																	'dimmed'
																		? 'opacity-40'
																		: 'opacity-100'
																"
															>
																<template
																	v-if="
																		row.data
																			.changedCells &&
																		row.data
																			.changedCells[
																			col
																				.key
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
																					.data
																					.changedCells[
																					col
																						.key
																				]
																					?.before
																			}}</span
																		>
																		<ArrowRight
																			:size="
																				10
																			"
																			class="shrink-0"
																		/>
																		<span
																			class="font-bold"
																			>{{
																				row
																					.data
																					.changedCells[
																					col
																						.key
																				]
																					?.after
																			}}</span
																		>
																	</span>
																</template>
																<span
																	v-else
																	:class="
																		row.data
																			.cells[
																			col
																				.key
																		] ===
																		'NULL'
																			? 'italic text-gray-400 dark:text-gray-500'
																			: ''
																	"
																>
																	{{
																		row.data
																			.cells[
																			col
																				.key
																		]
																	}}
																</span>
															</span>
														</div>
													</div>
												</div>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<!-- Nota informativa opzionale -->
						<Transition
							:name="
								prefersReducedMotion ? 'wb-none' : 'wb-cmd-fade'
							"
							mode="out-in"
						>
							<p
								v-if="mmActiveMeta.note"
								:key="mmActiveMeta.note"
								class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
							>
								{{ mmActiveMeta.note }}
							</p>
						</Transition>

						<!-- Output Proiezione / RETURNING / ORDER BY / LIMIT opzionale -->
						<Transition
							:name="sceneTransitionName"
							mode="out-in"
						>
							<div
								v-if="
									mmActiveMeta.showSecondaryOutput &&
									mmActiveMeta.outputColumns &&
									mmActiveMeta.outputRows
								"
								:key="secondaryOutputKey"
								class="space-y-3"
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
											mmActiveMeta.outputTitle ||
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
														v-for="col in mmActiveMeta.outputColumns"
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
													v-for="(
														r, idx
													) in mmActiveMeta.outputRows"
													:key="idx"
												>
													<td
														v-for="col in mmActiveMeta.outputColumns"
														:key="col"
														class="px-3 py-2 text-gray-800 dark:text-gray-100"
													>
														<span
															:class="
																r[col] ===
																'NULL'
																	? 'italic text-gray-400 dark:text-gray-500'
																	: ''
															"
														>
															{{ r[col] }}
														</span>
													</td>
												</tr>
											</tbody>
										</table>
									</div>
								</div>
							</div>
						</Transition>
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

					<!-- SCENA 5: GRAFO RELAZIONI PK ↔ FK CON ARCHI SVG BEZIER -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'relation-graph'
						"
						class="space-y-3"
					>
						<!-- Fallback responsive compatto su schermi stretti -->
						<div class="flex flex-wrap gap-2 md:hidden">
							<div
								v-for="edge in currentFrame.scene.edges"
								:key="'mob-' + edge.id"
								class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold"
								:class="getEdgePillClass(edge.state)"
							>
								<Link2 :size="10" />
								<span>
									{{ edge.fromTableId }}.{{ edge.fromColKey }}
									→ {{ edge.toTableId }}.{{ edge.toColKey }}
								</span>
								<span v-if="edge.cardinality" class="opacity-75">
									({{ edge.cardinality }})
								</span>
								<span v-if="edge.actionLabel" class="font-bold">
									· {{ edge.actionLabel }}
								</span>
							</div>
						</div>

						<!-- Contenitore grafo con overlay SVG -->
						<div ref="graphContainerRef" class="relative">
							<!-- LAYOUT A: PIRAMIDE ROVESCIATA PER M:N (JUNCTION TABLE) -->
							<div
								v-if="currentFrame.scene.layout === 'junction'"
								class="flex flex-col"
							>
								<!-- Riga superiore: Entità A (sx) & Entità B (dx) -->
								<div
									class="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10 items-start"
								>
									<!-- Entità A (left) -->
									<div class="flex flex-col gap-3 min-w-0">
										<div
											v-for="tbl in getGraphTablesByPosition(
												currentFrame.scene.tables,
												'left',
											)"
											:key="tbl.id"
											:data-cw-table="tbl.id"
											class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
										>
											<div
												class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
											>
												<span
													class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
												>
													<Table
														:size="12"
														class="text-emerald-500 shrink-0"
													/>
													<span>{{
														tbl.tableName
													}}</span>
												</span>
												<span
													v-if="tbl.role"
													class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ tbl.role }}
												</span>
											</div>
											<div class="overflow-x-auto">
												<table
													class="w-full text-left border-collapse font-mono text-[11px]"
												>
													<thead>
														<tr
															class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
														>
															<th
																v-for="col in tbl.columns"
																:key="col.key"
																:data-cw-anchor="`${tbl.id}:${col.key}`"
																class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
															>
																<span
																	class="inline-flex items-center gap-1"
																>
																	<span>{{
																		col.label
																	}}</span>
																	<span
																		v-if="
																			col.badge ===
																				'PK' ||
																			col.badge ===
																				'PK+FK'
																		"
																		class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																	>
																		<Key
																			:size="
																				8
																			"
																		/>
																		PK
																	</span>
																</span>
															</th>
														</tr>
													</thead>
													<tbody
														class="divide-y divide-gray-100 dark:divide-gray-800/70"
													>
														<tr
															v-for="row in tbl.rows"
															:key="row.id"
															:class="
																getGraphRowClass(
																	row.status,
																)
															"
														>
															<td
																v-for="col in tbl.columns"
																:key="col.key"
																class="px-2.5 py-1.5 whitespace-nowrap"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</td>
														</tr>
													</tbody>
												</table>
											</div>
										</div>
									</div>

									<!-- Entità B (right) -->
									<div class="flex flex-col gap-3 min-w-0">
										<div
											v-for="tbl in getGraphTablesByPosition(
												currentFrame.scene.tables,
												'right',
											)"
											:key="tbl.id"
											:data-cw-table="tbl.id"
											class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-opacity duration-200"
											:class="
												isGraphTableDimmed(tbl.id)
													? 'opacity-35'
													: 'opacity-100'
											"
										>
											<div
												class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
											>
												<span
													class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
												>
													<Table
														:size="12"
														class="text-emerald-500 shrink-0"
													/>
													<span>{{
														tbl.tableName
													}}</span>
												</span>
												<span
													v-if="tbl.role"
													class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ tbl.role }}
												</span>
											</div>
											<div class="overflow-x-auto">
												<table
													class="w-full text-left border-collapse font-mono text-[11px]"
												>
													<thead>
														<tr
															class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
														>
															<th
																v-for="col in tbl.columns"
																:key="col.key"
																:data-cw-anchor="`${tbl.id}:${col.key}`"
																class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
															>
																<span
																	class="inline-flex items-center gap-1"
																>
																	<span>{{
																		col.label
																	}}</span>
																	<span
																		v-if="
																			col.badge ===
																				'PK' ||
																			col.badge ===
																				'PK+FK'
																		"
																		class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																	>
																		<Key
																			:size="
																				8
																			"
																		/>
																		PK
																	</span>
																</span>
															</th>
														</tr>
													</thead>
													<tbody
														class="divide-y divide-gray-100 dark:divide-gray-800/70"
													>
														<tr
															v-for="row in tbl.rows"
															:key="row.id"
															:class="
																getGraphRowClass(
																	row.status,
																)
															"
														>
															<td
																v-for="col in tbl.columns"
																:key="col.key"
																class="px-2.5 py-1.5 whitespace-nowrap"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</td>
														</tr>
													</tbody>
												</table>
											</div>
										</div>
									</div>
								</div>

								<!-- Riga inferiore: Tabella Ponte centrata con corridoio verticale dedicato (~84-96px) -->
								<div
									class="mt-6 md:mt-24 flex justify-center min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'center',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="w-full md:max-w-[360px] rounded-xl border-2 border-purple-300 dark:border-purple-700/80 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
									>
										<div
											class="px-3 py-1.5 bg-purple-50/90 dark:bg-purple-950/50 border-b border-purple-200 dark:border-purple-800/70 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-purple-900 dark:text-purple-200 truncate"
											>
												<Link2
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300"
											>
												{{ tbl.role }}
											</span>
										</div>
										<div class="overflow-x-auto">
											<table
												class="w-full text-left border-collapse font-mono text-[11px]"
											>
												<thead>
													<tr
														class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
													>
														<th
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	FK
																</span>
															</span>
														</th>
													</tr>
												</thead>
												<tbody
													class="divide-y divide-gray-100 dark:divide-gray-800/70"
												>
													<tr
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															{{
																row.cells[
																	col.key
																]
															}}
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>
							</div>

							<!-- LAYOUT B: PARENT-CHILDREN CON CORRIDOIO CENTRALE GARANTITO (136px) -->
							<div
								v-else
								class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_136px_minmax(0,1.25fr)] gap-y-4 md:gap-y-0 items-center"
							>
								<!-- Colonna 1: Padre (centrata verticalmente per apertura a ventaglio simmetrica) -->
								<div
									class="md:col-start-1 self-center flex flex-col gap-3 min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'left',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
									>
										<div
											class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/45 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-emerald-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
											>
												{{ tbl.role }}
											</span>
										</div>
										<div class="overflow-x-auto">
											<table
												class="w-full text-left border-collapse font-mono text-[11px]"
											>
												<thead>
													<tr
														class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
													>
														<th
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key
																		:size="
																			8
																		"
																	/>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2
																		:size="
																			8
																		"
																	/>
																	FK
																</span>
															</span>
														</th>
													</tr>
												</thead>
												<tbody
													class="divide-y divide-gray-100 dark:divide-gray-800/70"
												>
													<tr
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															{{
																row.cells[
																	col.key
																]
															}}
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>

								<!-- Colonna 3: Figlie impilate (Colonna 2 = corridoio libero 136px) -->
								<div
									class="md:col-start-3 flex flex-col gap-3.5 min-w-0"
								>
									<div
										v-for="tbl in getGraphTablesByPosition(
											currentFrame.scene.tables,
											'right',
										)"
										:key="tbl.id"
										:data-cw-table="tbl.id"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden transition-opacity duration-200"
										:class="
											isGraphTableDimmed(tbl.id)
												? 'opacity-35'
												: 'opacity-100'
										"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{ tbl.tableName }}</span>
											</span>
											<span
												v-if="tbl.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ tbl.role }}
											</span>
										</div>
										<div class="overflow-x-auto">
											<table
												class="w-full text-left border-collapse font-mono text-[11px]"
											>
												<thead>
													<tr
														class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
													>
														<th
															v-for="col in tbl.columns"
															:key="col.key"
															:data-cw-anchor="`${tbl.id}:${col.key}`"
															class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
														>
															<span
																class="inline-flex items-center gap-1"
															>
																<span>{{
																	col.label
																}}</span>
																<span
																	v-if="
																		col.badge ===
																			'PK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key
																		:size="
																			8
																		"
																	/>
																	PK
																</span>
																<span
																	v-if="
																		col.badge ===
																			'FK' ||
																		col.badge ===
																			'PK+FK'
																	"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2
																		:size="
																			8
																		"
																	/>
																	FK
																</span>
															</span>
														</th>
													</tr>
												</thead>
												<tbody
													class="divide-y divide-gray-100 dark:divide-gray-800/70"
												>
													<tr
														v-for="row in tbl.rows"
														:key="row.id"
														:class="
															getGraphRowClass(
																row.status,
															)
														"
													>
														<td
															v-for="col in tbl.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															<template
																v-if="
																	row.changedCells &&
																	row
																		.changedCells[
																		col.key
																	]
																"
															>
																<span
																	class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-200/70 dark:bg-sky-900/70 text-sky-900 dark:text-sky-100"
																>
																	<span
																		class="line-through opacity-70"
																	>
																		{{
																			row
																				.changedCells[
																				col
																					.key
																			]
																				?.before
																		}}
																	</span>
																	<ArrowRight
																		:size="
																			9
																		"
																	/>
																	<span
																		class="font-bold"
																	>
																		{{
																			row
																				.changedCells[
																				col
																					.key
																			]
																				?.after
																		}}
																	</span>
																</span>
															</template>
															<span
																v-else
																:class="
																	row.cells[
																		col.key
																	] === 'NULL'
																		? 'italic text-sky-600 dark:text-sky-400 font-semibold'
																		: ''
																"
															>
																{{
																	row.cells[
																		col.key
																	]
																}}
															</span>
														</td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>
							</div>

							<!-- Overlay SVG curve Bezier dinamiche + particelle animate (desktop md+) -->
							<svg
								v-if="computedEdges.length > 0"
								class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
							>
								<defs>
									<marker
										id="cw-arrow-normal"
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
										id="cw-arrow-active"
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
										id="cw-arrow-blocked"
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
										id="cw-arrow-cascade"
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
										id="cw-arrow-set-null"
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
										id="cw-arrow-set-default"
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
									v-for="item in computedEdges"
									:key="item.edge.id"
									:class="
										item.dimmed
											? 'opacity-25 transition-opacity duration-200'
											: 'opacity-100 transition-opacity duration-200'
									"
								>
									<!-- Track base morbido -->
									<path
										:d="item.flowPath"
										fill="none"
										:stroke-width="item.dimmed ? 1.5 : 2.5"
										stroke-opacity="0.22"
										:class="
											getEdgeStrokeClass(item.edge.state)
										"
									/>
									<!-- Curva tratteggiata animata nella direzione logica del flusso -->
									<path
										:d="item.flowPath"
										fill="none"
										:stroke-width="item.dimmed ? 1.4 : 2"
										:stroke-dasharray="
											item.dimmed ? undefined : '6 6'
										"
										:marker-end="`url(#${getEdgeMarkerId(item.edge.state)})`"
										:class="[
											getEdgeStrokeClass(item.edge.state),
											item.dimmed
												? ''
												: item.edge.state === 'blocked'
													? 'cw-edge-blocked'
													: 'cw-edge-flow',
										]"
									/>
									<!-- Particella luminosa (nessuna se bloccato, attenuato o reduced-motion) -->
									<circle
										v-if="
											!item.dimmed &&
											item.edge.state !== 'blocked' &&
											!prefersReducedMotion
										"
										:key="item.flowPath"
										r="3.2"
										:class="
											getEdgeDotClass(item.edge.state)
										"
									>
										<animateMotion
											dur="2.2s"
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
										:class="
											getEdgeStrokeClass(item.edge.state)
										"
									/>
								</g>

								<!-- Port handle circolare deduplicato lato PK (1 per ancora PK unica) -->
								<circle
									v-for="pk in uniquePkPorts"
									:key="'pk-port-' + pk.key"
									:cx="pk.x"
									:cy="pk.y"
									r="4"
									stroke-width="2"
									class="fill-white dark:fill-slate-900 transition-opacity duration-200"
									:class="[
										getEdgeStrokeClass(pk.state),
										pk.dimmed ? 'opacity-25' : 'opacity-100',
									]"
								/>
							</svg>

							<!-- Layer badge HTML centrato nel corridoio (t = 0.5) + cardinalità 1 (deduplicata) / N -->
							<div
								v-if="computedEdges.length > 0"
								class="hidden md:block absolute inset-0 pointer-events-none z-20"
							>
								<template
									v-for="item in computedEdges"
									:key="'lbl-' + item.edge.id"
								>
									<!-- Cardinalità N vicino al port FK -->
									<span
										:style="{
											left: `${item.fkCardX}px`,
											top: `${item.fkCardY}px`,
										}"
										class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-gray-500 dark:text-gray-400 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-gray-200/70 dark:border-gray-700/70 transition-opacity duration-200"
										:class="
											item.dimmed
												? 'opacity-25'
												: 'opacity-100'
										"
									>
										N
									</span>
									<!-- Badge centrale compatto -->
									<div
										v-if="item.edge.actionLabel"
										:style="{
											left: `${item.labelX}px`,
											top: `${item.labelY}px`,
										}"
										class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border shadow-xs font-mono text-[9px] font-bold whitespace-nowrap transition-opacity duration-200"
										:class="[
											getEdgePillClass(item.edge.state),
											item.dimmed
												? 'opacity-25'
												: 'opacity-100',
										]"
									>
										{{ item.edge.actionLabel }}
									</div>
								</template>

								<!-- Un solo micro-badge 1 per ciascuna ancora PK unica -->
								<span
									v-for="pk in uniquePkPorts"
									:key="'pk-card-' + pk.key"
									:style="{
										left: `${pk.cardX}px`,
										top: `${pk.cardY}px`,
									}"
									class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-emerald-200/80 dark:border-emerald-800/80 transition-opacity duration-200"
									:class="
										pk.dimmed ? 'opacity-25' : 'opacity-100'
									"
								>
									1
								</span>
							</div>
						</div>

						<!-- Nota informativa opzionale -->
						<p
							v-if="currentFrame.scene.note"
							class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
						>
							{{ currentFrame.scene.note }}
						</p>
					</div>

					<!-- SCENA 6: MATCHING RIGA-PER-RIGA JOIN (FASE 3.2) -->
					<div
						v-else-if="currentFrame.scene.kind === 'join-match'"
						class="space-y-3"
					>
						<!-- Intestazione sintetica JOIN -->
						<div class="flex items-center justify-between gap-2 flex-wrap">
							<span
								class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70"
							>
								{{ currentFrame.scene.joinLabel }}
							</span>
							<span
								v-if="currentFrame.scene.onLabel"
								class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-white/90 dark:bg-gray-900/90 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
							>
								{{ currentFrame.scene.onLabel }}
							</span>
						</div>

						<!-- Stage con overflow-x-auto esterno e relative min-w-full interno -->
						<div class="overflow-x-auto">
							<div ref="joinStageRef" class="relative min-w-full">
								<div
									class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_128px_minmax(0,1fr)] items-start gap-y-4"
								>
									<!-- Tabella Sinistra -->
									<div
										data-cw-join-card="left"
										class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-emerald-500 shrink-0"
												/>
												<span>{{
													currentFrame.scene.leftTable.tableName
												}}</span>
												<span
													v-if="currentFrame.scene.leftTable.alias"
													class="px-1 rounded text-[9px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													{{ currentFrame.scene.leftTable.alias }}
												</span>
											</span>
											<span
												v-if="currentFrame.scene.leftTable.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ currentFrame.scene.leftTable.role }}
											</span>
										</div>
										<div class="overflow-x-auto">
											<table
												class="w-full text-left border-collapse font-mono text-[11px]"
											>
												<thead>
													<tr
														class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
													>
														<th
															v-for="col in currentFrame.scene.leftTable.columns"
															:key="col.key"
															class="px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap"
															:class="
																col.highlight
																	? 'bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
																	: 'text-gray-500 dark:text-gray-400'
															"
														>
															<span class="inline-flex items-center gap-1">
																<span>{{ col.label }}</span>
																<span
																	v-if="col.badge === 'PK'"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key :size="8" />
																	PK
																</span>
																<span
																	v-if="col.badge === 'FK'"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2 :size="8" />
																	FK
																</span>
															</span>
														</th>
													</tr>
												</thead>
												<tbody
													class="divide-y divide-gray-100 dark:divide-gray-800/70"
												>
													<tr
														v-for="row in currentFrame.scene.leftTable.rows"
														:key="row.id"
														:data-cw-join-row="`left:${row.id}`"
														:class="getJoinMatchRowClass(row.status)"
													>
														<td
															v-for="col in currentFrame.scene.leftTable.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															<span
																:class="
																	row.cells[col.key] === 'NULL'
																		? 'italic text-sky-600 dark:text-sky-400 font-semibold'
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

									<!-- Corridoio centrale dedicato (128px su md+) -->
									<div
										class="hidden md:block self-stretch pointer-events-none select-none"
									/>

									<!-- Tabella Destra -->
									<div
										data-cw-join-card="right"
										class="md:col-start-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden min-w-0"
									>
										<div
											class="px-3 py-1.5 bg-gray-100/85 dark:bg-gray-800/75 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
										>
											<span
												class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												<Table
													:size="12"
													class="text-purple-500 shrink-0"
												/>
												<span>{{
													currentFrame.scene.rightTable.tableName
												}}</span>
												<span
													v-if="currentFrame.scene.rightTable.alias"
													class="px-1 rounded text-[9px] bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
												>
													{{ currentFrame.scene.rightTable.alias }}
												</span>
											</span>
											<span
												v-if="currentFrame.scene.rightTable.role"
												class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-gray-200/80 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
											>
												{{ currentFrame.scene.rightTable.role }}
											</span>
										</div>
										<div class="overflow-x-auto">
											<table
												class="w-full text-left border-collapse font-mono text-[11px]"
											>
												<thead>
													<tr
														class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
													>
														<th
															v-for="col in currentFrame.scene.rightTable.columns"
															:key="col.key"
															class="px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap"
															:class="
																col.highlight
																	? 'bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
																	: 'text-gray-500 dark:text-gray-400'
															"
														>
															<span class="inline-flex items-center gap-1">
																<span>{{ col.label }}</span>
																<span
																	v-if="col.badge === 'PK'"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
																>
																	<Key :size="8" />
																	PK
																</span>
																<span
																	v-if="col.badge === 'FK'"
																	class="inline-flex items-center gap-0.5 px-1 rounded text-[8px] font-bold bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
																>
																	<Link2 :size="8" />
																	FK
																</span>
															</span>
														</th>
													</tr>
												</thead>
												<tbody
													class="divide-y divide-gray-100 dark:divide-gray-800/70"
												>
													<tr
														v-for="row in currentFrame.scene.rightTable.rows"
														:key="row.id"
														:data-cw-join-row="`right:${row.id}`"
														:class="getJoinMatchRowClass(row.status)"
													>
														<td
															v-for="col in currentFrame.scene.rightTable.columns"
															:key="col.key"
															class="px-2.5 py-1.5 whitespace-nowrap"
														>
															<span
																:class="
																	row.cells[col.key] === 'NULL'
																		? 'italic text-sky-600 dark:text-sky-400 font-semibold'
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
								</div>

								<!-- Overlay SVG Archi Bezier Join (desktop md+) -->
								<svg
									v-if="
										computedJoinEdges.length > 0 ||
										computedJoinNullStubs.length > 0
									"
									class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
								>
									<defs>
										<marker
											id="cw-join-arrow-match"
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
											id="cw-join-arrow-cross"
											markerWidth="5"
											markerHeight="5"
											refX="4.5"
											refY="2.5"
											orient="auto"
										>
											<path
												d="M0,0.5 L5,2.5 L0,4.5 L1.2,2.5 Z"
												class="fill-purple-500 dark:fill-purple-400"
											/>
										</marker>
										<marker
											id="cw-join-arrow-null"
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
									</defs>

									<g
										v-for="item in computedJoinEdges"
										:key="item.edge.id"
										:class="
											item.edge.state === 'dimmed'
												? 'opacity-25'
												: 'opacity-100'
										"
									>
										<path
											:d="item.d"
											fill="none"
											stroke-width="2.2"
											stroke-opacity="0.22"
											:class="
												item.edge.state === 'cross'
													? 'stroke-purple-500 dark:stroke-purple-400'
													: 'stroke-emerald-500 dark:stroke-emerald-400'
											"
										/>
										<path
											:d="item.d"
											fill="none"
											stroke-width="1.8"
											:stroke-dasharray="
												item.edge.state === 'dimmed'
													? undefined
													: '6 5'
											"
											:marker-end="
												item.edge.state === 'cross'
													? 'url(#cw-join-arrow-cross)'
													: 'url(#cw-join-arrow-match)'
											"
											:class="[
												item.edge.state === 'cross'
													? 'stroke-purple-500 dark:stroke-purple-400'
													: 'stroke-emerald-500 dark:stroke-emerald-400',
												item.edge.state !== 'dimmed'
													? 'cw-edge-flow'
													: '',
											]"
										/>
										<circle
											v-if="
												item.edge.state !== 'dimmed' &&
												!prefersReducedMotion
											"
											:key="item.d"
											r="2.8"
											:class="
												item.edge.state === 'cross'
													? 'fill-purple-500 dark:fill-purple-400'
													: 'fill-emerald-500 dark:fill-emerald-400'
											"
										>
											<animateMotion
												dur="2.1s"
												repeatCount="indefinite"
												:path="item.d"
											/>
										</circle>
									</g>

									<g
										v-for="stub in computedJoinNullStubs"
										:key="`cw-null-${stub.indicator.side}-${stub.indicator.rowId}`"
									>
										<path
											:d="stub.d"
											fill="none"
											stroke-width="1.8"
											stroke-dasharray="4 4"
											marker-end="url(#cw-join-arrow-null)"
											class="stroke-sky-500 dark:stroke-sky-400"
										/>
										<circle
											:cx="stub.portX"
											:cy="stub.portY"
											r="3.5"
											stroke-width="2"
											class="fill-white dark:fill-slate-900 stroke-sky-500 dark:stroke-sky-400"
										/>
									</g>

									<circle
										v-for="[id, port] in uniqueJoinLeftPorts"
										:key="`cw-jlp-${id}`"
										:cx="port.x"
										:cy="port.y"
										r="3.5"
										stroke-width="2"
										class="fill-white dark:fill-slate-900"
										:class="
											port.state === 'cross'
												? 'stroke-purple-500 dark:stroke-purple-400'
												: 'stroke-emerald-500 dark:stroke-emerald-400'
										"
									/>
									<circle
										v-for="[id, port] in uniqueJoinRightPorts"
										:key="`cw-jrp-${id}`"
										:cx="port.x"
										:cy="port.y"
										r="3.5"
										stroke-width="2"
										class="fill-white dark:fill-slate-900"
										:class="
											port.state === 'cross'
												? 'stroke-purple-500 dark:stroke-purple-400'
												: 'stroke-emerald-500 dark:stroke-emerald-400'
										"
									/>
								</svg>

								<!-- Pill NULL centrate nel corridoio -->
								<div
									v-if="computedJoinNullStubs.length > 0"
									class="hidden md:block absolute inset-0 pointer-events-none z-20"
								>
									<span
										v-for="stub in computedJoinNullStubs"
										:key="`cw-pill-${stub.indicator.side}-${stub.indicator.rowId}`"
										:style="{
											left: `${stub.pillX}px`,
											top: `${stub.pillY}px`,
										}"
										class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border font-mono text-[9px] font-bold whitespace-nowrap shadow-xs bg-sky-50 dark:bg-sky-950/95 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700"
									>
										{{ stub.indicator.label }}
									</span>
								</div>
							</div>
						</div>

						<!-- Mini-tabella Risultato opzionale -->
						<div
							v-if="
								currentFrame.scene.outputRows &&
								currentFrame.scene.outputColumns
							"
							class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
						>
							<div
								class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center gap-1.5"
							>
								<ArrowDown
									:size="12"
									class="text-emerald-600 dark:text-emerald-400"
								/>
								<span
									class="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-200"
								>
									{{
										currentFrame.scene.outputTitle ||
										"Risultato JOIN"
									}}
								</span>
							</div>
							<div class="overflow-x-auto">
								<table
									class="w-full text-left border-collapse font-mono text-[11px]"
								>
									<thead>
										<tr
											class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
										>
											<th
												v-for="col in currentFrame.scene.outputColumns"
												:key="col"
												class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
											>
												{{ col }}
											</th>
										</tr>
									</thead>
									<tbody
										class="divide-y divide-gray-100 dark:divide-gray-800/70"
									>
										<tr
											v-for="(row, rIdx) in currentFrame.scene.outputRows"
											:key="rIdx"
											class="text-gray-800 dark:text-gray-200"
										>
											<td
												v-for="col in currentFrame.scene.outputColumns"
												:key="col"
												class="px-2.5 py-1 whitespace-nowrap"
											>
												<span
													v-if="row[col] === 'NULL'"
													class="inline-flex px-1.5 py-0.2 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
												>
													NULL
												</span>
												<span v-else>{{ row[col] }}</span>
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
					</div>

					<!-- SCENA 7A: ANIMAZIONI STEP-BY-STEP AGGREGAZIONI / GROUP BY (FLIP) / HAVING -->
					<GroupByMotionScene
						v-else-if="
							currentFrame.scene.kind === 'groupby-motion'
						"
						:scene="currentFrame.scene"
						:direction="navDirection"
						:reduced-motion="prefersReducedMotion"
						@flip-active="isMotionFlipActive = $event"
					/>

					<!-- SCENA 7B: PIPELINE ESECUZIONE SQL & ORDINE CLAUSOLE -->
					<div
						v-else-if="
							currentFrame.scene.kind === 'execution-pipeline'
						"
						class="ep-stage space-y-3"
						:style="{
							'--mm-dir-scale':
								navDirection === 'back' ? '0.6' : '1',
						}"
					>
						<!-- Barra compatta fasi esecuzione (permanenza DOM) -->
						<div
							v-if="
								currentFrame.scene.pipelineSteps &&
								currentFrame.scene.pipelineSteps.length > 0
							"
							class="space-y-1.5"
						>
							<p
								class="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
							>
								Ordine reale di esecuzione PostgreSQL
							</p>
							<div class="overflow-x-auto pb-1">
								<div class="flex items-center gap-1.5 min-w-max py-0.5 px-0.5">
								<template
									v-for="(st, sIdx) in currentFrame.scene.pipelineSteps"
									:key="`${st.step}-${st.clause}`"
								>
									<div
										class="ep-stage-pill px-2 py-1 rounded-lg border flex items-center gap-1.5 font-mono text-[10px]"
										:class="
											st.status === 'blocked'
												? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 font-bold ring-2 ring-red-400/40 dark:ring-red-500/35'
												: st.status === 'highlight'
													? 'bg-emerald-600 border-emerald-600 text-white font-bold shadow-xs ring-2 ring-emerald-400/50 dark:ring-emerald-400/40 scale-[1.03]'
													: st.status === 'active'
														? 'bg-white dark:bg-gray-900 border-emerald-200 dark:border-emerald-800/70 text-gray-800 dark:text-gray-200 font-semibold'
														: 'bg-gray-100/70 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-600 opacity-50'
										"
									>
										<span
											class="inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold transition-colors duration-300"
											:class="
												st.status === 'blocked'
													? 'bg-red-600 text-white'
													: st.status === 'highlight'
														? 'bg-white text-emerald-700'
														: st.status === 'active'
															? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
															: 'bg-gray-200 dark:bg-gray-800 text-gray-500'
											"
										>
											{{ st.step }}
										</span>
										<span>{{ st.clause }}</span>
										<span
											v-if="st.badge"
											class="px-1.5 py-0.2 rounded text-[9px] transition-colors duration-300"
											:class="
												st.status === 'highlight'
													? 'bg-emerald-700/80 text-emerald-100'
													: st.status === 'blocked'
														? 'bg-red-600 text-white'
														: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
											"
										>
											{{ st.badge }}
										</span>
									</div>
									<ArrowRight
										v-if="
											sIdx <
											currentFrame.scene.pipelineSteps
												.length -
												1
										"
										:size="11"
										class="text-gray-400 dark:text-gray-600 shrink-0"
									/>
								</template>
								</div>
							</div>
						</div>

						<!-- Griglia comparativa Ordine di Scrittura vs Ordine Reale di Esecuzione -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'ep-block'"
							mode="out-in"
						>
							<div
								v-if="
									currentFrame.scene.orderComparison &&
									currentFrame.scene.orderComparison.length > 0
								"
								:key="`ord-${safeFrameIndex}`"
								class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
							>
								<div
									class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
								>
									<span>Come la scrivi (Ordine SQL)</span>
									<span>Quando PostgreSQL la esegue (Step reale)</span>
								</div>
								<div
									class="divide-y divide-gray-100 dark:divide-gray-800/80"
								>
									<div
										v-for="row in currentFrame.scene.orderComparison"
										:key="`${row.writtenOrder}-${row.clause}`"
										class="px-3 py-2 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center transition-colors duration-300"
										:class="
											row.highlight
												? 'bg-amber-50/60 dark:bg-amber-950/25'
												: ''
										"
									>
										<div class="flex items-center gap-2 min-w-0">
											<span
												class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px] font-bold text-gray-500 dark:text-gray-400 shrink-0"
											>
												#{{ row.writtenOrder }}
											</span>
											<span
												class="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate"
											>
												{{ row.snippet }}
											</span>
										</div>
										<div
											class="flex items-center justify-between gap-2 min-w-0"
										>
											<span
												class="text-[11px] text-gray-600 dark:text-gray-300 leading-snug"
											>
												{{ row.role }}
											</span>
											<span
												class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0"
												:class="
													row.highlight
														? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
														: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
												"
											>
												Step {{ row.execStep }}
											</span>
										</div>
									</div>
								</div>
							</div>
						</Transition>

						<!-- Blocco Errore SQLSTATE 42803 -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'ep-block'"
							mode="out-in"
						>
							<div
								v-if="currentFrame.scene.errorBlock"
								class="rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/45 p-3.5 space-y-2"
							>
								<div
									class="flex items-center justify-between gap-2 flex-wrap"
								>
									<div class="flex items-center gap-2">
										<AlertTriangle
											:size="15"
											class="text-red-600 dark:text-red-400 shrink-0"
										/>
										<span
											class="font-mono text-[11px] font-bold text-red-800 dark:text-red-200"
										>
											{{
												currentFrame.scene.errorBlock
													.stageLabel
											}}
										</span>
									</div>
									<span
										class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white"
									>
										SQLSTATE
										{{ currentFrame.scene.errorBlock.sqlState }}
									</span>
								</div>
								<p
									class="font-mono text-[11px] px-2.5 py-1.5 rounded bg-white/80 dark:bg-gray-950/60 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
								>
									{{ currentFrame.scene.errorBlock.title }}
								</p>
								<p
									class="text-xs text-red-900 dark:text-red-100 leading-relaxed"
								>
									{{ currentFrame.scene.errorBlock.detail }}
								</p>
							</div>
						</Transition>

						<!-- Tabella righe ingresso / filtro WHERE o NULL (permanenza DOM tra step consecutivi) -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'ep-block'"
							mode="out-in"
						>
							<div
								v-if="currentFrame.scene.inputStage"
								class="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs overflow-hidden"
							>
								<div
									class="px-3 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-950/60 flex items-center justify-between gap-2 flex-wrap"
								>
									<span
										class="text-[11px] font-bold text-gray-800 dark:text-gray-200"
									>
										{{ currentFrame.scene.inputStage.title }}
									</span>
									<Transition
										:name="
											prefersReducedMotion
												? 'wb-none'
												: 'ep-badge'
										"
										mode="out-in"
									>
										<span
											v-if="
												currentFrame.scene.inputStage
													.filterBadge
											"
											:key="
												currentFrame.scene.inputStage
													.filterBadge
											"
											class="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200"
										>
											{{
												currentFrame.scene.inputStage
													.filterBadge
											}}
										</span>
									</Transition>
								</div>
								<div class="overflow-x-auto">
									<table
										class="w-full text-left border-collapse font-mono text-[11px]"
									>
										<thead>
											<tr
												class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/40"
											>
												<th
													class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
												>
													Stato
												</th>
												<th
													v-for="col in currentFrame.scene.inputStage.columns"
													:key="col"
													class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
												>
													{{ col }}
												</th>
											</tr>
										</thead>
										<tbody
											class="divide-y divide-gray-100 dark:divide-gray-800/70"
										>
											<tr
												v-for="r in currentFrame.scene.inputStage.rows"
												:key="r.id"
												class="ep-input-row"
												:class="
													r.status === 'excluded'
														? 'bg-red-50/75 dark:bg-red-950/35 text-red-700/85 dark:text-red-300/85 line-through opacity-65 shadow-[inset_3px_0_0_#ef4444] dark:shadow-[inset_3px_0_0_#f87171]'
														: r.status === 'kept'
															? 'bg-emerald-100/80 dark:bg-emerald-500/20 text-slate-900 dark:text-emerald-50 font-medium shadow-[inset_3px_0_0_#10b981] dark:shadow-[inset_3px_0_0_#34d399]'
															: 'text-gray-800 dark:text-gray-200'
												"
											>
												<td class="px-2.5 py-1.5 whitespace-nowrap">
													<span
														v-if="r.status === 'excluded'"
														class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 transition-colors duration-300"
													>
														<XCircle :size="10" />
														{{ r.badge || "Scartata" }}
													</span>
													<span
														v-else-if="r.status === 'kept'"
														class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-colors duration-300"
													>
														<CheckCircle2 :size="10" />
														{{ r.badge || "Passa" }}
													</span>
													<span
														v-else
														class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-sans font-medium bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 transition-colors duration-300"
													>
														{{ r.badge || "In tabella" }}
													</span>
												</td>
												<td
													v-for="col in currentFrame.scene.inputStage.columns"
													:key="col"
													class="px-2.5 py-1.5 whitespace-nowrap"
												>
													<span
														v-if="r.cells[col] === 'NULL'"
														class="px-1.5 py-0.2 rounded text-[10px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
													>
														NULL
													</span>
													<span v-else>{{ r.cells[col] }}</span>
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</Transition>

						<!-- Griglia Bucket GROUP BY + Aggregazioni + HAVING (chiavi stabili per morph in-place) -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'ep-block'"
							mode="out-in"
						>
							<div
								v-if="currentFrame.scene.bucketsStage"
								class="space-y-2"
							>
								<div
									class="flex items-center justify-between gap-2 flex-wrap"
								>
									<span
										class="text-[11px] font-bold text-gray-700 dark:text-gray-200"
									>
										{{ currentFrame.scene.bucketsStage.title }}
									</span>
									<Transition
										:name="
											prefersReducedMotion
												? 'wb-none'
												: 'ep-badge'
										"
										mode="out-in"
									>
										<span
											v-if="
												currentFrame.scene.bucketsStage
													.havingBadge
											"
											:key="
												currentFrame.scene.bucketsStage
													.havingBadge
											"
											class="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800/60"
										>
											{{
												currentFrame.scene.bucketsStage
													.havingBadge
											}}
										</span>
									</Transition>
								</div>

								<div
									class="grid gap-2.5"
									:class="
										currentFrame.scene.bucketsStage.buckets
											.length === 1
											? 'grid-cols-1'
											: 'grid-cols-1 md:grid-cols-2'
									"
								>
									<div
										v-for="(b, bIdx) in currentFrame.scene.bucketsStage.buckets"
										:key="b.id"
										class="ep-bucket-card rounded-xl border p-3 flex flex-col justify-between gap-2"
										:style="{
											'--ep-stagger': `${bIdx * 75}ms`,
										}"
										:class="
											b.status === 'rejected'
												? 'border-dashed border-2 border-red-400 dark:border-red-700 bg-red-50/55 dark:bg-red-950/30 opacity-65'
												: b.status === 'accepted'
													? 'border-emerald-400/90 dark:border-emerald-600/80 bg-emerald-50/35 dark:bg-emerald-950/20 shadow-xs'
													: 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs'
										"
									>
										<div
											class="flex items-center justify-between gap-2 flex-wrap"
										>
											<span
												class="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100"
											>
												{{ b.keyLabel }}
											</span>
											<Transition
												:name="
													prefersReducedMotion
														? 'wb-none'
														: 'ep-badge'
												"
												mode="out-in"
											>
												<span
													v-if="b.status === 'accepted'"
													key="accepted"
													class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
												>
													<CheckCircle2 :size="10" />
													{{ b.statusBadge || "Ammesso" }}
												</span>
												<span
													v-else-if="b.status === 'rejected'"
													key="rejected"
													class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300"
												>
													<XCircle :size="10" />
													{{
														b.statusBadge ||
														"Scartato da HAVING"
													}}
												</span>
											</Transition>
										</div>

										<div
											class="space-y-1 font-mono text-[10px]"
										>
											<div
												v-for="r in b.rows"
												:key="r.id"
												class="px-2 py-1 rounded bg-gray-50 dark:bg-gray-950/70 border border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
											>
												<span>{{ r.text }}</span>
												<span
													v-if="r.highlightNull"
													class="px-1 py-0.2 rounded text-[9px] font-bold italic bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 shrink-0"
												>
													NULL
												</span>
											</div>
										</div>

										<Transition
											:name="
												prefersReducedMotion
													? 'wb-none'
													: 'ep-block'
											"
										>
											<div
												v-if="b.aggregates.length > 0"
												class="flex flex-wrap gap-1.5 pt-1.5 border-t border-gray-100 dark:border-gray-800"
											>
												<span
													v-for="(ag, aIdx) in b.aggregates"
													:key="ag.label"
													class="ep-pill-enter inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold"
													:style="{
														'--ep-pill-stagger': `${aIdx * 65}ms`,
													}"
													:class="
														ag.accent === 'sky'
															? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60'
															: ag.accent === 'purple'
																? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60'
																: ag.accent === 'amber'
																	? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
																	: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
													"
												>
													<span>{{ ag.label }}</span>
													<span class="opacity-60">=</span>
													<span class="font-bold">{{ ag.value }}</span>
												</span>
											</div>
										</Transition>
									</div>
								</div>
							</div>
						</Transition>

						<!-- Mini-tabella Risultato finale opzionale -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'ep-block'"
							mode="out-in"
						>
							<div
								v-if="
									currentFrame.scene.outputRows &&
									currentFrame.scene.outputColumns
								"
								:key="`ep-out-${currentFrame.scene.outputTitle || safeFrameIndex}`"
								class="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white/95 dark:bg-gray-900/95 shadow-xs overflow-hidden"
							>
								<div
									class="px-3 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between gap-2 flex-wrap"
								>
									<div class="flex items-center gap-1.5">
										<ArrowDown
											:size="12"
											class="text-emerald-600 dark:text-emerald-400"
										/>
										<span
											class="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-200"
										>
											{{
												currentFrame.scene.outputTitle ||
												"Risultato Finale"
											}}
										</span>
									</div>
									<div
										v-if="currentFrame.scene.outputBadges"
										class="flex items-center gap-1"
									>
										<span
											v-for="badge in currentFrame.scene.outputBadges"
											:key="badge"
											class="px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300"
										>
											{{ badge }}
										</span>
									</div>
								</div>
								<div class="overflow-x-auto">
									<table
										class="w-full text-left border-collapse font-mono text-[11px]"
									>
										<thead>
											<tr
												class="border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50"
											>
												<th
													v-for="col in currentFrame.scene.outputColumns"
													:key="col"
													class="px-2.5 py-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap"
												>
													{{ col }}
												</th>
											</tr>
										</thead>
										<tbody
											class="divide-y divide-gray-100 dark:divide-gray-800/70"
										>
											<tr
												v-for="(row, rIdx) in currentFrame.scene.outputRows"
												:key="rIdx"
												class="text-gray-800 dark:text-gray-200"
											>
												<td
													v-for="col in currentFrame.scene.outputColumns"
													:key="col"
													class="px-2.5 py-1 whitespace-nowrap"
												>
													{{ row[col] }}
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</Transition>

						<!-- Nota informativa opzionale -->
						<Transition
							:name="prefersReducedMotion ? 'wb-none' : 'wb-cmd-fade'"
							mode="out-in"
						>
							<p
								v-if="currentFrame.scene.note"
								:key="currentFrame.scene.note"
								class="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2"
							>
								{{ currentFrame.scene.note }}
							</p>
						</Transition>
					</div>
				</div>
				</Transition>
			</div>

			<!-- Didascalia pulita -->
			<p
				class="text-xs text-gray-700 dark:text-gray-300 leading-relaxed pt-2 border-t border-gray-200/80 dark:border-gray-800/80"
			>
				{{ currentFrame.caption }}
			</p>
		</div>

		<!-- Controlli Lavagna: Indietro / Pallini / Avanti -->
		<div
			class="px-4 py-2.5 rounded-b-xl border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2"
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
						idx === safeFrameIndex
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
/* === VARIABILI GLOBALI KEYNOTE MAGIC MOVE === */
.cw-whiteboard-root {
	--mm-ease: cubic-bezier(0.22, 1, 0.36, 1);
	--mm-speed-scale: 1;
	--mm-dir-scale: 1;
}

/* === INGRESSO DISCRETO ALLO SCROLL (INTERSECTION OBSERVER) === */
.cw-reveal-pending {
	opacity: 0;
	transform: translateY(12px);
}

.cw-reveal-enter {
	opacity: 1;
	transform: translateY(0);
	transition:
		opacity calc(680ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(680ms * var(--mm-speed-scale)) var(--mm-ease);
}

/* === TRANSIZIONI DIREZIONALI ALTRE SCENE (~600ms forward, ~360ms back) === */
.wb-slide-forward-leave-active {
	transition:
		opacity calc(240ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(240ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-forward-enter-active {
	transition:
		opacity calc(360ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(360ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-forward-enter-from {
	opacity: 0;
	transform: translateX(18px);
}
.wb-slide-forward-leave-to {
	opacity: 0;
	transform: translateX(-14px);
}

.wb-slide-back-leave-active {
	transition:
		opacity calc(144ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(144ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-back-enter-active {
	transition:
		opacity calc(216ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(216ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-slide-back-enter-from {
	opacity: 0;
	transform: translateX(-18px);
}
.wb-slide-back-leave-to {
	opacity: 0;
	transform: translateX(14px);
}

.wb-cmd-fade-enter-active,
.wb-cmd-fade-leave-active {
	transition:
		opacity calc(220ms * var(--mm-speed-scale)) var(--mm-ease),
		transform calc(220ms * var(--mm-speed-scale)) var(--mm-ease);
}
.wb-cmd-fade-enter-from {
	opacity: 0;
	transform: translateY(3px);
}
.wb-cmd-fade-leave-to {
	opacity: 0;
	transform: translateY(-3px);
}

/* === MOTORE GRID + FLEX PER SCENA 'table-flow' (MAGIC MOVE) === */
.mm-table {
	--mm-speed: calc(var(--mm-speed-scale) * var(--mm-dir-scale));
}

.mm-row-shell {
	display: grid;
	grid-template-rows: 1fr;
}

.mm-row-clip {
	overflow: hidden;
	min-height: 0;
	opacity: 1;
}

.mm-row-collapsed {
	grid-template-rows: 0fr;
}

.mm-row-collapsed > .mm-row-clip {
	opacity: 0;
}

.mm-row-expanded {
	grid-template-rows: 1fr;
}

.mm-row-expanded > .mm-row-clip {
	opacity: 1;
}

.mm-row-exiting {
	transition: grid-template-rows
		calc(var(--mm-row-exit-collapse-dur) * var(--mm-speed)) var(--mm-ease)
		calc(var(--mm-row-exit-collapse-delay) * var(--mm-speed));
}

.mm-row-exiting > .mm-row-clip {
	transition: opacity calc(var(--mm-row-exit-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-row-exit-fade-delay) * var(--mm-speed));
}

.mm-row-entering {
	transition: grid-template-rows
		calc(var(--mm-row-enter-expand-dur) * var(--mm-speed)) var(--mm-ease)
		calc(var(--mm-row-enter-expand-delay) * var(--mm-speed));
}

.mm-row-entering > .mm-row-clip {
	transition: opacity calc(var(--mm-row-enter-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-row-enter-fade-delay) * var(--mm-speed));
}

.mm-row-content {
	transition:
		background-color calc(800ms * var(--mm-speed)) var(--mm-ease),
		color calc(800ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(800ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(800ms * var(--mm-speed)) var(--mm-ease);
}

.mm-tbody > .mm-row-shell:last-child .mm-row-content {
	border-bottom-color: transparent;
}

.mm-col-slot {
	flex-grow: 0;
	flex-shrink: 0;
	min-width: 0;
	padding: 0;
	border: 0;
	overflow: hidden;
	box-sizing: border-box;
}

.mm-col-inner {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	opacity: 1;
}

.mm-col-collapsed > .mm-col-inner {
	opacity: 0;
}

.mm-col-expanded > .mm-col-inner {
	opacity: 1;
}

.mm-col-exiting {
	transition:
		flex-basis calc(var(--mm-col-exit-collapse-dur) * var(--mm-speed))
			var(--mm-ease)
			calc(var(--mm-col-exit-collapse-delay) * var(--mm-speed)),
		background-color calc(750ms * var(--mm-speed)) var(--mm-ease),
		color calc(750ms * var(--mm-speed)) var(--mm-ease);
}

.mm-col-exiting > .mm-col-inner {
	transition: opacity calc(var(--mm-col-exit-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-col-exit-fade-delay) * var(--mm-speed));
}

.mm-col-entering {
	transition:
		flex-basis calc(var(--mm-col-enter-expand-dur) * var(--mm-speed))
			var(--mm-ease)
			calc(var(--mm-col-enter-expand-delay) * var(--mm-speed)),
		background-color calc(750ms * var(--mm-speed)) var(--mm-ease),
		color calc(750ms * var(--mm-speed)) var(--mm-ease);
}

.mm-col-entering > .mm-col-inner {
	transition: opacity calc(var(--mm-col-enter-fade-dur) * var(--mm-speed))
		var(--mm-ease) calc(var(--mm-col-enter-fade-delay) * var(--mm-speed));
}

.mm-col-staying {
	transition:
		flex-basis calc(var(--mm-col-stay-dur) * var(--mm-speed)) var(--mm-ease)
			calc(var(--mm-col-stay-delay) * var(--mm-speed)),
		background-color calc(780ms * var(--mm-speed)) var(--mm-ease),
		color calc(780ms * var(--mm-speed)) var(--mm-ease);
}

/* Fase prepare: disattiva le transizioni durante il paint iniziale (0fr / 0%) */
.mm-phase-prepare .mm-row-shell,
.mm-phase-prepare .mm-row-clip,
.mm-phase-prepare .mm-col-slot,
.mm-phase-prepare .mm-col-inner {
	transition: none !important;
}

/* === IMPULSI CROMATICI MORBIDI SU CAMBIO STATO / CELLA (~850ms) === */
@keyframes mm-pulse-emerald {
	0% {
		box-shadow: inset 0 0 0 0 rgba(16, 185, 129, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(16, 185, 129, 0.45);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(16, 185, 129, 0);
	}
}

@keyframes mm-pulse-amber {
	0% {
		box-shadow: inset 0 0 0 0 rgba(245, 158, 11, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(245, 158, 11, 0.52);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(245, 158, 11, 0);
	}
}

@keyframes mm-pulse-red {
	0% {
		box-shadow: inset 0 0 0 0 rgba(239, 68, 68, 0);
	}
	32% {
		box-shadow: inset 0 0 0 1px rgba(239, 68, 68, 0.48);
	}
	100% {
		box-shadow: inset 0 0 0 0 rgba(239, 68, 68, 0);
	}
}

.mm-pulse-emerald {
	animation: mm-pulse-emerald calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-pulse-amber {
	animation: mm-pulse-amber calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-pulse-red {
	animation: mm-pulse-red calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-cell-pulse-emerald {
	animation: mm-pulse-emerald calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-cell-pulse-amber {
	animation: mm-pulse-amber calc(850ms * var(--mm-speed)) var(--mm-ease);
}

.mm-cell-pulse-red {
	animation: mm-pulse-red calc(850ms * var(--mm-speed)) var(--mm-ease);
}

/* === ANIMAZIONI MAGIC MOVE PER SCENA 'execution-pipeline' === */
.ep-stage {
	--mm-speed: calc(var(--mm-speed-scale) * var(--mm-dir-scale));
}

.ep-stage-pill {
	transition:
		background-color calc(540ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(540ms * var(--mm-speed)) var(--mm-ease),
		color calc(540ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(540ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(540ms * var(--mm-speed)) var(--mm-ease),
		transform calc(540ms * var(--mm-speed)) var(--mm-ease);
}

.ep-input-row {
	transition:
		background-color calc(640ms * var(--mm-speed)) var(--mm-ease),
		color calc(640ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(640ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(640ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(640ms * var(--mm-speed)) var(--mm-ease);
}

@keyframes ep-card-in {
	from {
		opacity: 0;
		transform: translateY(10px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}

.ep-bucket-card {
	animation: ep-card-in calc(520ms * var(--mm-speed)) var(--mm-ease)
		calc(var(--ep-stagger, 0ms) * var(--mm-speed)) both;
	transition:
		background-color calc(660ms * var(--mm-speed)) var(--mm-ease),
		border-color calc(660ms * var(--mm-speed)) var(--mm-ease),
		opacity calc(660ms * var(--mm-speed)) var(--mm-ease),
		box-shadow calc(660ms * var(--mm-speed)) var(--mm-ease),
		transform calc(660ms * var(--mm-speed)) var(--mm-ease);
}

.ep-pill-enter {
	animation: ep-card-in calc(420ms * var(--mm-speed)) var(--mm-ease)
		calc(var(--ep-pill-stagger, 0ms) * var(--mm-speed)) both;
}

.ep-block-enter-active {
	transition:
		opacity calc(460ms * var(--mm-speed)) var(--mm-ease),
		transform calc(460ms * var(--mm-speed)) var(--mm-ease);
}
.ep-block-leave-active {
	transition:
		opacity calc(240ms * var(--mm-speed)) var(--mm-ease),
		transform calc(240ms * var(--mm-speed)) var(--mm-ease);
}
.ep-block-enter-from {
	opacity: 0;
	transform: translateY(10px);
}
.ep-block-leave-to {
	opacity: 0;
	transform: translateY(-6px);
}

.ep-badge-enter-active,
.ep-badge-leave-active {
	transition:
		opacity calc(320ms * var(--mm-speed)) var(--mm-ease),
		transform calc(320ms * var(--mm-speed)) var(--mm-ease);
}
.ep-badge-enter-from,
.ep-badge-leave-to {
	opacity: 0;
	transform: translateY(3px) scale(0.96);
}

/* === ARCHI SVG (relation-graph & join-match) === */
@keyframes cw-dash-flow {
	from {
		stroke-dashoffset: 24;
	}
	to {
		stroke-dashoffset: 0;
	}
}

@keyframes cw-pulse-block {
	0%,
	100% {
		stroke-opacity: 0.45;
	}
	50% {
		stroke-opacity: 1;
	}
}

.cw-edge-flow {
	animation: cw-dash-flow 1.2s linear infinite;
}

.cw-edge-blocked {
	animation: cw-pulse-block 1.3s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
	.cw-whiteboard-root {
		--mm-speed-scale: 0;
	}
	.cw-reveal-pending,
	.cw-reveal-enter {
		opacity: 1 !important;
		transform: none !important;
		transition: none !important;
	}
	.mm-row-shell,
	.mm-row-clip,
	.mm-row-content,
	.mm-col-slot,
	.mm-col-inner,
	.ep-stage-pill,
	.ep-input-row,
	.ep-bucket-card,
	.ep-pill-enter,
	.ep-block-enter-active,
	.ep-block-leave-active,
	.ep-badge-enter-active,
	.ep-badge-leave-active,
	.wb-slide-forward-enter-active,
	.wb-slide-forward-leave-active,
	.wb-slide-back-enter-active,
	.wb-slide-back-leave-active,
	.wb-cmd-fade-enter-active,
	.wb-cmd-fade-leave-active {
		transition-duration: 0.01ms !important;
		transition-delay: 0ms !important;
		animation: none !important;
	}
	.cw-edge-flow,
	.cw-edge-blocked {
		animation: none;
	}
}
</style>
