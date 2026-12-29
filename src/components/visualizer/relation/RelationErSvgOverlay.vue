<script setup lang="ts">
import {
	formatRelationSignature,
	getErDotClass,
	getErEdgeBadgeClass,
	getErMarkerId,
	getErStrokeClass,
} from "./relationModel";
import type { ComputedErEdge, UniqueErPkPort } from "./types";

defineProps<{
	computedErEdges: ComputedErEdge[];
	uniqueErPkPorts: UniqueErPkPort[];
	prefersReducedMotion: boolean;
}>();

const emit = defineEmits<{
	(e: "hover-fk", constraintName: string | null): void;
	(e: "toggle-pin-fk", constraintName: string): void;
}>();
</script>

<template>
	<!-- Overlay SVG curve Bezier animate (desktop md+) -->
	<svg
		v-if="computedErEdges.length > 0"
		class="hidden md:block absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
	>
		<defs>
			<marker
				id="rv-arrow-normal"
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
				id="rv-arrow-highlight"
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
				id="rv-arrow-blocked"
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
				id="rv-arrow-cascade"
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
				id="rv-arrow-set-null"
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
				id="rv-arrow-set-default"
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
			v-for="item in computedErEdges"
			:key="item.fk.constraintName"
			:class="
				item.dimmed
					? 'opacity-25 transition-opacity duration-200'
					: 'opacity-100 transition-opacity duration-200'
			"
		>
			<!-- Area di hit trasparente per hover/click comodo -->
			<path
				:d="item.d"
				fill="none"
				stroke="transparent"
				stroke-width="14"
				class="pointer-events-auto cursor-pointer"
				@mouseenter="emit('hover-fk', item.fk.constraintName)"
				@mouseleave="emit('hover-fk', null)"
				@click="emit('toggle-pin-fk', item.fk.constraintName)"
			/>
			<!-- Track base discreto -->
			<path
				:d="item.flowPath"
				fill="none"
				:stroke-width="item.state === 'normal' ? 1.8 : 2.8"
				:stroke-opacity="item.state === 'normal' ? 0.55 : 0.22"
				:class="getErStrokeClass(item.state)"
			/>
			<!-- Curva animata solo su eventi/interazione (a riposo linea discreta e pulita) -->
			<path
				:d="item.flowPath"
				fill="none"
				:stroke-width="item.state === 'normal' ? 1.5 : 2.2"
				:stroke-dasharray="
					item.state === 'normal' || item.dimmed ? undefined : '6 6'
				"
				:marker-end="`url(#${getErMarkerId(item.state)})`"
				:class="[
					getErStrokeClass(item.state),
					item.dimmed
						? ''
						: item.state === 'blocked'
							? 'rv-edge-blocked'
							: item.state === 'normal'
								? ''
								: 'rv-edge-flow-active',
				]"
			/>
			<!-- Particella luminosa su hover/pin/propagazione (mai su blocco, a riposo o reduced-motion) -->
			<circle
				v-if="item.showParticle && !prefersReducedMotion"
				:key="item.flowPath"
				r="3.2"
				:class="getErDotClass(item.state)"
			>
				<animateMotion
					dur="1.9s"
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
				:class="getErStrokeClass(item.state)"
			/>
		</g>

		<!-- Port handle circolare deduplicato lato PK (1 per ancora PK unica) -->
		<circle
			v-for="pk in uniqueErPkPorts"
			:key="'rv-pk-port-' + pk.key"
			:cx="pk.x"
			:cy="pk.y"
			r="4"
			stroke-width="2"
			class="fill-white dark:fill-slate-900 transition-opacity duration-200"
			:class="[
				getErStrokeClass(pk.state),
				pk.dimmed ? 'opacity-25' : 'opacity-100',
			]"
		/>
	</svg>

	<!-- Badge HTML compatti al centro del corridoio (t = 0.5) + cardinalità 1 (deduplicata) / N -->
	<div
		v-if="computedErEdges.length > 0"
		class="hidden md:block absolute inset-0 pointer-events-none z-20"
	>
		<template
			v-for="item in computedErEdges"
			:key="'er-lbl-' + item.fk.constraintName"
		>
			<span
				:style="{
					left: `${item.fkCardX}px`,
					top: `${item.fkCardY}px`,
				}"
				class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-gray-500 dark:text-gray-400 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-gray-200/70 dark:border-gray-700/70 transition-opacity duration-200"
				:class="item.dimmed ? 'opacity-25' : ''"
			>
				N
			</span>
			<button
				:style="{
					left: `${item.labelX}px`,
					top: `${item.labelY}px`,
				}"
				@mouseenter="emit('hover-fk', item.fk.constraintName)"
				@mouseleave="emit('hover-fk', null)"
				@click="emit('toggle-pin-fk', item.fk.constraintName)"
				:title="`${formatRelationSignature(item.fk)} · ON DELETE ${item.fk.onDelete}`"
				class="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border shadow-xs font-mono text-[9px] font-bold whitespace-nowrap transition-all duration-200"
				:class="[
					getErEdgeBadgeClass(item.fk, item.state),
					item.dimmed ? 'opacity-25' : 'opacity-100',
				]"
			>
				<span v-if="item.state === 'blocked'">
					✕ {{ item.fk.onDelete }}
				</span>
				<span v-else>{{ item.fk.onDelete }}</span>
			</button>
		</template>

		<!-- Un solo micro-badge 1 per ciascuna ancora PK unica -->
		<span
			v-for="pk in uniqueErPkPorts"
			:key="'rv-pk-card-' + pk.key"
			:style="{
				left: `${pk.cardX}px`,
				top: `${pk.cardY}px`,
			}"
			class="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-gray-900/95 px-1 rounded border border-emerald-200/80 dark:border-emerald-800/80 transition-opacity duration-200"
			:class="pk.dimmed ? 'opacity-25' : ''"
		>
			1
		</span>
	</div>
</template>

<style scoped>
@keyframes rv-dash-flow {
	from {
		stroke-dashoffset: 24;
	}
	to {
		stroke-dashoffset: 0;
	}
}

@keyframes rv-pulse-block {
	0%,
	100% {
		stroke-opacity: 0.45;
	}
	50% {
		stroke-opacity: 1;
	}
}

.rv-edge-flow-active {
	animation: rv-dash-flow 1.05s linear infinite;
}

.rv-edge-blocked {
	animation: rv-pulse-block 1.3s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
	.rv-edge-flow-active,
	.rv-edge-blocked {
		animation: none;
	}
}
</style>
