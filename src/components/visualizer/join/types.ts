import type { JoinType } from "../../../services/ast";

export type SpotlightFocus =
	| { kind: "left"; index: number }
	| { kind: "right"; index: number }
	| { kind: "result"; index: number }
	| { kind: "edge"; edgeId: string };

export interface ResolvedJoinStep {
	stepIndex: number;
	type: JoinType;
	leftTable: string;
	leftAlias?: string;
	rightTable: string;
	rightAlias?: string;
	leftColumn: string | null;
	rightColumn: string | null;
	onDisplay: string | null;
}

export type RowMatchStatus = "matched" | "cross" | "preserved-null" | "excluded";

export interface MatchPair {
	id: string;
	leftIndex: number;
	rightIndex: number;
	kind: "matched" | "cross";
	joinValue?: string;
}

export interface StepMatchingResult {
	pairs: MatchPair[];
	leftStatuses: RowMatchStatus[];
	rightStatuses: RowMatchStatus[];
	matchedCount: number;
	nullCount: number;
	excludedCount: number;
}

export interface ChainLineageEntry {
	tableIndices: Record<string, number | null>;
}

export interface ResultRowMapping {
	leftIndex: number | null;
	rightIndex: number | null;
	edgeId: string | null;
}

export interface SpotlightSets {
	active: boolean;
	leftIndices: Set<number>;
	rightIndices: Set<number>;
	edgeIds: Set<string>;
	resultIndices: Set<number>;
}

export interface ComputedJoinEdge {
	pair: MatchPair;
	d: string;
	portX1: number;
	portY1: number;
	portX2: number;
	portY2: number;
	highlighted: boolean;
	dimmed: boolean;
	isCrossIdle: boolean;
	showParticle: boolean;
}

export interface ComputedNullStub {
	key: string;
	side: "left" | "right";
	rowIndex: number;
	d: string;
	portX: number;
	portY: number;
	pillX: number;
	pillY: number;
	highlighted: boolean;
	dimmed: boolean;
}

export interface JoinPortPoint {
	x: number;
	y: number;
	highlighted: boolean;
	dimmed: boolean;
	isCross: boolean;
}
