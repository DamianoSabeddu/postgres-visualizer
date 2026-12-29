import { ref, watch, type Ref } from "vue";
import type { ForeignKeyRelation, TableSnapshot } from "../../../services/db";
import { useReducedMotion } from "../../../composables/useReducedMotion";
import {
	buildHorizontalBezier,
	computeSpreadOffset,
	useResizeRecompute,
} from "../../../composables/useSvgCurves";
import { isFkRelatedToParentSelection } from "./relationModel";
import type {
	ComputedErEdge,
	ErEdgeVisualState,
	ParentSelection,
	UniqueErPkPort,
} from "./types";

export function useRelationErOverlay(params: {
	erContainerRef: Ref<HTMLElement | null>;
	getForeignKeys: () => ForeignKeyRelation[];
	getTablesData: () => Record<string, TableSnapshot>;
	getActiveParentSelection: () => ParentSelection | null;
	getErEdgeVisualState: (fk: ForeignKeyRelation) => ErEdgeVisualState;
	isErEdgeDimmed: (fk: ForeignKeyRelation) => boolean;
	watchSources: () => unknown[];
}) {
	const {
		erContainerRef,
		getForeignKeys,
		getTablesData,
		getActiveParentSelection,
		getErEdgeVisualState,
		isErEdgeDimmed,
		watchSources,
	} = params;

	const { prefersReducedMotion } = useReducedMotion();
	const computedErEdges = ref<ComputedErEdge[]>([]);
	const uniqueErPkPorts = ref<UniqueErPkPort[]>([]);

	const computeErPaths = () => {
		const container = erContainerRef.value;
		const foreignKeys = getForeignKeys();
		if (!container || foreignKeys.length === 0) {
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
		for (const fk of foreignKeys) {
			const targetKey = `${fk.targetTable}:${fk.targetColumns[0] ?? ""}`;
			const list = incomingByTarget.get(targetKey) ?? [];
			list.push(fk.constraintName);
			incomingByTarget.set(targetKey, list);
		}

		const tablesData = getTablesData();
		const activeParent = getActiveParentSelection();
		const next: ComputedErEdge[] = [];
		const pkPortMap = new Map<string, UniqueErPkPort>();

		for (const fk of foreignKeys) {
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
			const spread = computeSpreadOffset(idx, count, 5);
			const arriveY2 = Math.min(
				Math.max(baseY2 + spread, tRect.top - cRect.top + 8),
				tRect.bottom - cRect.top - 8,
			);

			const dir = portX2 >= portX1 ? 1 : -1;
			// Ferma le punte ~6px prima dei port dot così non si sovrappongono mai al pallino
			const pathX1 = portX1 + dir * 6;
			const pathX2 = portX2 - dir * 6;

			const { forwardPath, reversePath, midpoint } = buildHorizontalBezier(
				pathX1,
				portY1,
				pathX2,
				arriveY2,
				30,
				0.45,
			);

			const state = getErEdgeVisualState(fk);
			const dimmed = isErEdgeDimmed(fk);

			// Direzione logica: propagazione ON DELETE (o selezione da riga padre) scorre Padre -> Figlia
			const isReverseFlow =
				state === "cascade" ||
				state === "set-null" ||
				state === "set-default" ||
				(state === "highlight" &&
					isFkRelatedToParentSelection(fk, activeParent, tablesData));

			// Particella attiva solo su eventi/hover/pin (mai su blocco, a riposo o archi attenuati)
			const showParticle =
				!dimmed && state !== "blocked" && state !== "normal";

			next.push({
				fk,
				d: forwardPath,
				flowPath: isReverseFlow ? reversePath : forwardPath,
				portX1,
				portY1,
				portX2,
				portY2: baseY2,
				labelX: midpoint.x,
				labelY: midpoint.y,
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

	const { scheduleRecompute } = useResizeRecompute(
		erContainerRef,
		computeErPaths,
	);

	watch(
		watchSources,
		() => {
			scheduleRecompute();
		},
		{ deep: true, immediate: true },
	);

	return {
		computedErEdges,
		uniqueErPkPorts,
		prefersReducedMotion,
	};
}
