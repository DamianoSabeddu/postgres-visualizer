<script setup lang="ts">
import type {
	ComputedJoinEdge,
	ComputedNullStub,
	JoinPortPoint,
} from "./types";

defineProps<{
	computedEdges: ComputedJoinEdge[];
	computedNullStubs: ComputedNullStub[];
	uniqueLeftPorts: [number, JoinPortPoint][];
	uniqueRightPorts: [number, JoinPortPoint][];
}>();
</script>

<template>
	<!-- OVERLAY SVG ARCHI BEZIER (DESKTOP md+) -->
	<svg
		v-if="computedEdges.length > 0 || computedNullStubs.length > 0"
		class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
	>
		<defs>
			<marker
				id="jv-arrow-match"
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
				id="jv-arrow-cross"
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
				id="jv-arrow-null"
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

		<!-- Archi di Match / Cross -->
		<g
			v-for="edge in computedEdges"
			:key="edge.pair.id"
			class="transition-opacity duration-150"
			:class="
				edge.dimmed
					? 'opacity-15'
					: edge.isCrossIdle
						? 'opacity-25'
						: 'opacity-100'
			"
		>
			<!-- Track morbido -->
			<path
				:d="edge.d"
				fill="none"
				:stroke-width="
					edge.highlighted ? 3.2 : edge.isCrossIdle ? 1.2 : 2.2
				"
				stroke-opacity="0.22"
				:class="
					edge.pair.kind === 'cross'
						? 'stroke-purple-500 dark:stroke-purple-400'
						: 'stroke-emerald-500 dark:stroke-emerald-400'
				"
			/>
			<!-- Linea principale -->
			<path
				:d="edge.d"
				fill="none"
				:stroke-width="
					edge.highlighted ? 2.4 : edge.isCrossIdle ? 1.1 : 1.8
				"
				:stroke-dasharray="
					edge.dimmed || edge.isCrossIdle ? undefined : '6 5'
				"
				:marker-end="
					edge.isCrossIdle
						? undefined
						: edge.pair.kind === 'cross'
							? 'url(#jv-arrow-cross)'
							: 'url(#jv-arrow-match)'
				"
				:class="[
					edge.pair.kind === 'cross'
						? 'stroke-purple-500 dark:stroke-purple-400'
						: 'stroke-emerald-500 dark:stroke-emerald-400',
					!edge.dimmed && !edge.isCrossIdle ? 'jv-edge-flow' : '',
				]"
			/>
			<!-- Particella luminosa animata -->
			<circle
				v-if="edge.showParticle"
				:key="edge.d"
				:r="edge.highlighted ? 3.2 : 2.6"
				:class="
					edge.pair.kind === 'cross'
						? 'fill-purple-500 dark:fill-purple-400'
						: 'fill-emerald-500 dark:fill-emerald-400'
				"
			>
				<animateMotion dur="2s" repeatCount="indefinite" :path="edge.d" />
			</circle>
		</g>

		<!-- Stub per righe senza corrispondenza preservate (LEFT / RIGHT / FULL) -->
		<g
			v-for="stub in computedNullStubs"
			:key="stub.key"
			class="transition-opacity duration-150"
			:class="stub.dimmed ? 'opacity-20' : 'opacity-100'"
		>
			<path
				:d="stub.d"
				fill="none"
				:stroke-width="stub.highlighted ? 2.4 : 1.8"
				stroke-dasharray="4 4"
				marker-end="url(#jv-arrow-null)"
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

		<!-- Port dot deduplicati lato sinistro -->
		<circle
			v-for="[idx, port] in uniqueLeftPorts"
			:key="`lp-${idx}`"
			:cx="port.x"
			:cy="port.y"
			r="3.5"
			stroke-width="2"
			class="fill-white dark:fill-slate-900 transition-opacity duration-150"
			:class="[
				port.isCross
					? 'stroke-purple-500 dark:stroke-purple-400'
					: 'stroke-emerald-500 dark:stroke-emerald-400',
				port.dimmed ? 'opacity-25' : 'opacity-100',
			]"
		/>

		<!-- Port dot deduplicati lato destro -->
		<circle
			v-for="[idx, port] in uniqueRightPorts"
			:key="`rp-${idx}`"
			:cx="port.x"
			:cy="port.y"
			r="3.5"
			stroke-width="2"
			class="fill-white dark:fill-slate-900 transition-opacity duration-150"
			:class="[
				port.isCross
					? 'stroke-purple-500 dark:stroke-purple-400'
					: 'stroke-emerald-500 dark:stroke-emerald-400',
				port.dimmed ? 'opacity-25' : 'opacity-100',
			]"
		/>
	</svg>

	<!-- PILL NULL NEL CORRIDOIO CENTRALE (ZERO SOVRAPPOSIZIONE CON LE TABELLE) -->
	<div
		v-if="computedNullStubs.length > 0"
		class="hidden md:block absolute inset-0 pointer-events-none z-20"
	>
		<span
			v-for="stub in computedNullStubs"
			:key="`pill-${stub.key}`"
			:style="{
				left: `${stub.pillX}px`,
				top: `${stub.pillY}px`,
			}"
			class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold whitespace-nowrap shadow-xs transition-opacity duration-150 bg-sky-50 dark:bg-sky-950/95 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700"
			:class="stub.dimmed ? 'opacity-20' : 'opacity-100'"
		>
			{{ stub.side === "left" ? "→ NULL" : "NULL ←" }}
		</span>
	</div>
</template>

<style scoped>
@keyframes jv-dash-flow {
	from {
		stroke-dashoffset: 22;
	}
	to {
		stroke-dashoffset: 0;
	}
}

.jv-edge-flow {
	animation: jv-dash-flow 1.2s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
	.jv-edge-flow {
		animation: none;
	}
}
</style>
