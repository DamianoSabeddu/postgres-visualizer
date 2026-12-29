import type {
	FlowColumn,
	FlowRow,
	WhiteboardFrame,
} from "../../../../curriculum/types";

export type NavDirection = "forward" | "back";
export type MagicItemState = "entering" | "staying" | "exiting";
export type MagicMoveKind = "double" | "single-row" | "single-col" | "cell-only";
export type MagicPhase = "idle" | "prepare" | "active";
export type MagicPulseTone = "emerald" | "amber" | "red";

export interface EffectiveFlowColumn {
	key: string;
	label: string;
	isInfo?: boolean;
	infoTooltip?: string;
	highlight?: FlowColumn["highlight"];
}

export interface EffectiveTableFlow {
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

export interface MagicFlowCol extends EffectiveFlowColumn {
	state: MagicItemState;
	basisFrom: number;
	basisTo: number;
}

export interface MagicFlowRow {
	key: string;
	data: FlowRow;
	state: MagicItemState;
	pulse: MagicPulseTone | null;
	pulsingCells: Record<string, MagicPulseTone>;
}

export interface MagicTimingVars {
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

export const INFO_COL_KEY = "__info__";
export const BASE_DURATION_MS: Record<MagicMoveKind, number> = {
	double: 1900,
	"single-row": 1100,
	"single-col": 1100,
	"cell-only": 850,
};
export const CLEANUP_MARGIN_MS = 60;

export const DEFAULT_TIMING_VARS: MagicTimingVars = {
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

type TableFlowSceneData = Extract<
	WhiteboardFrame["scene"],
	{ kind: "table-flow" }
>;

const areTableFlowSnapshotsEqual = (
	a: TableFlowSceneData,
	b: TableFlowSceneData,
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

export const computeColumnWeights = (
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

export const resolveEffectiveTableFlow = (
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

export const mergeOrderedKeys = (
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

export const buildTimingVars = (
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
