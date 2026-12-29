import { onBeforeUnmount, ref } from "vue";

export function useReducedMotion() {
	const prefersReducedMotion = ref(false);
	let mediaQuery: MediaQueryList | null = null;

	const update = () => {
		prefersReducedMotion.value = Boolean(mediaQuery?.matches);
	};

	if (
		typeof window !== "undefined" &&
		typeof window.matchMedia === "function"
	) {
		mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		update();
		mediaQuery.addEventListener?.("change", update);
	}

	onBeforeUnmount(() => {
		mediaQuery?.removeEventListener?.("change", update);
		mediaQuery = null;
	});

	return {
		prefersReducedMotion,
	};
}
