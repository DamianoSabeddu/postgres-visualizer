<script setup lang="ts">
import { computed } from "vue";
import { Codemirror } from "vue-codemirror";
import { sql } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";
import { useDark } from "@vueuse/core";

// Gestione del v-model in ingresso/uscita
const query = defineModel<string>({ required: true });

const isDark = useDark();
const extensions = computed(() => (isDark.value ? [sql(), oneDark] : [sql()]));
</script>

<template>
	<div class="flex flex-col h-full w-full">
		<!-- CodeMirror -->
		<div class="flex-1 overflow-auto text-sm">
			<Codemirror
				v-model="query"
				:extensions="extensions"
				:style="{ height: '100%', outline: 'none' }"
			/>
		</div>
	</div>
</template>
