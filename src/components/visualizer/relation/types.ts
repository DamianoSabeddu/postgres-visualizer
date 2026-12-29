import type { ForeignKeyRelation } from "../../../services/db";

export interface ParentSelection {
	tableName: string;
	pkCol: string;
	value: string;
}

export type ErEdgeVisualState =
	| "normal"
	| "highlight"
	| "blocked"
	| "cascade"
	| "set-null"
	| "set-default";

export interface ComputedErEdge {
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

export interface UniqueErPkPort {
	key: string;
	x: number;
	y: number;
	cardX: number;
	cardY: number;
	state: ErEdgeVisualState;
	dimmed: boolean;
}

export interface ErColumnsLayout {
	hasJunction: boolean;
	left: string[];
	middle: string[];
	right: string[];
}

export interface TableDiffCounts {
	inserted: number;
	updated: number;
	deleted: number;
	hasAny: boolean;
}

export interface ModifiedTableSummary {
	tableName: string;
	counts: TableDiffCounts;
	propagation: ForeignKeyRelation | null;
}

export type RowCrossHighlightState =
	| "source-selected"
	| "child-matched"
	| "dimmed"
	| "none";

export interface RelationGraphMeta {
	allTableNames: string[];
	outgoingCountByTable: Map<string, number>;
	targetTableSet: Set<string>;
	orderedTables: string[];
	erColumns: ErColumnsLayout;
}
