<script setup lang="ts">
import { Link2, ShieldAlert } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import type { ForeignKeyRelation } from "../../../services/db";
import type { DbErrorInfo } from "../../../store/useDbStore";
import { formatRelationSignature } from "./relationModel";

defineProps<{
	lastError: DbErrorInfo;
	blockedRelation: ForeignKeyRelation | null;
}>();

const { t } = useI18n();
</script>

<template>
	<div
		class="shrink-0 rounded-xl border border-red-300 dark:border-red-800/80 bg-red-50/95 dark:bg-red-950/45 p-4 space-y-2 shadow-xs"
	>
		<div class="flex items-center justify-between gap-2 flex-wrap">
			<div
				class="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300"
			>
				<ShieldAlert :size="15" class="shrink-0 animate-pulse" />
				<span>
					{{
						t("visualizers.relation.fkErrorBannerTitle", {
							code: lastError.code ?? "",
						})
					}}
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
			{{
				t("visualizers.relation.postgresDetail", {
					detail: lastError.detail,
				})
			}}
		</p>
	</div>
</template>
