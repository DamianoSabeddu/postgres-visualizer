import type { GroupByAggregateInfo } from "../../../services/ast";

export type PipelineStageId =
	| "from"
	| "join"
	| "where"
	| "groupby"
	| "aggregates"
	| "having"
	| "select"
	| "orderby"
	| "limit";

export type PlayerPhaseId =
	| "from"
	| "where"
	| "groupby"
	| "aggregates"
	| "having"
	| "result";

export interface PipelineNode {
	id: PipelineStageId;
	step: number;
	badge: string;
	label: string;
	active: boolean;
	blocked: boolean;
	counter: string;
	writtenRank: number;
}

export interface ComputedAggregatePill {
	label: string;
	alias?: string;
	valueText: string;
	fn: GroupByAggregateInfo["fn"];
}

export interface LabeledRow {
	rowKey: string;
	index: number;
	row: Record<string, any>;
	excluded: boolean;
	bucketSignature: string;
}

export interface BucketItem {
	signature: string;
	keyEntries: { col: string; value: any }[];
	title: string;
	shortLabel: string;
	rows: LabeledRow[];
	excludedSameGroupRows: LabeledRow[];
	aggregates: ComputedAggregatePill[];
	havingStatus: "accepted" | "rejected" | "none";
}

export interface HavingRejectedSummary {
	signature: string;
	shortLabel: string;
	title: string;
	rowCount: number;
}

export interface SelectedLineageInfo {
	signature: string;
	title: string;
	shortLabel: string;
	contributingRows: LabeledRow[];
	excludedSameGroupRows: LabeledRow[];
	havingRejectedBuckets: HavingRejectedSummary[];
	aggregates: ComputedAggregatePill[];
	havingStatus: BucketItem["havingStatus"];
	isGlobalGroup: boolean;
}

export interface AstClauseChip {
	id: string;
	clause: string;
	summary: string;
	stageId: PipelineStageId;
	execStep: number;
	badge: string;
	active: boolean;
}

export interface GroupByPipelineError {
	blockedStage: PipelineStageId | "syntax";
	stageTitle: string;
	sqlState: string | null;
	headline: string;
	tip: string;
	rawMessage: string;
	detail: string | null;
}
