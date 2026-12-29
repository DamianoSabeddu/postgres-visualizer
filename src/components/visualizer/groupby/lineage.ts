import {
	serializeGroupKeyTuple,
	serializeGroupKeyValue,
} from "../../../services/db";
import type { GroupByAnalysis } from "../../../services/ast";
import { readRowValue } from "./formatters";
import type {
	BucketItem,
	HavingRejectedSummary,
	SelectedLineageInfo,
} from "./types";

export const matchResultRowsToBuckets = (
	queryResult: Record<string, any>[],
	analysis: GroupByAnalysis | null,
	buckets: BucketItem[],
): (string | null)[] => {
	if (!analysis || buckets.length === 0) {
		return queryResult.map(() => null);
	}
	if (analysis.groupByColumns.length === 0) {
		return queryResult.map(() => "__ALL__");
	}

	const bucketSigSet = new Set(buckets.map((b) => b.signature));

	return queryResult.map((outRow) => {
		const directVals = analysis.groupByColumns.map((col) =>
			readRowValue(outRow, col),
		);
		if (directVals.every((v) => v !== undefined)) {
			const sig = serializeGroupKeyTuple(directVals);
			if (bucketSigSet.has(sig)) return sig;
		}

		const matched = buckets.find((bucket) => {
			if (bucket.havingStatus === "rejected") return false;
			return bucket.keyEntries.every((k) => {
				const targetKey = serializeGroupKeyValue(k.value);
				return Object.values(outRow).some(
					(v) => serializeGroupKeyValue(v) === targetKey,
				);
			});
		});

		return matched?.signature ?? null;
	});
};

export const computeSelectedLineage = (
	selectedSig: string | null,
	buckets: BucketItem[],
): SelectedLineageInfo | null => {
	if (!selectedSig) return null;
	const bucket = buckets.find((b) => b.signature === selectedSig);
	if (!bucket) return null;

	const havingRejectedBuckets: HavingRejectedSummary[] = buckets
		.filter((b) => b.havingStatus === "rejected")
		.map((b) => ({
			signature: b.signature,
			shortLabel: b.shortLabel,
			title: b.title,
			rowCount: b.rows.length,
		}));

	return {
		signature: bucket.signature,
		title: bucket.title,
		shortLabel: bucket.shortLabel,
		contributingRows: bucket.rows,
		excludedSameGroupRows: bucket.excludedSameGroupRows,
		havingRejectedBuckets,
		aggregates: bucket.aggregates,
		havingStatus: bucket.havingStatus,
		isGlobalGroup: bucket.signature === "__ALL__",
	};
};
