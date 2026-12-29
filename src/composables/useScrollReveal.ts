import { onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue";

export type ScrollRevealState = "ready" | "pending" | "revealed";

interface ScrollRevealOptions {
	threshold?: number;
	rootMargin?: string;
}

export function useScrollReveal(
	targetRef: Ref<HTMLElement | null>,
	reducedMotion: Ref<boolean>,
	options: ScrollRevealOptions = {},
) {
	const revealState = ref<ScrollRevealState>("ready");
	let observer: IntersectionObserver | null = null;
	let rafId: number | null = null;

	const disconnect = () => {
		observer?.disconnect();
		observer = null;
		if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
	};

	const triggerReveal = () => {
		disconnect();
		if (typeof requestAnimationFrame === "undefined") {
			revealState.value = "revealed";
			return;
		}
		rafId = requestAnimationFrame(() => {
			rafId = null;
			revealState.value = "revealed";
		});
	};

	watch(reducedMotion, (reduced) => {
		if (reduced) {
			disconnect();
			revealState.value = "revealed";
		}
	});

	onMounted(() => {
		if (
			typeof window === "undefined" ||
			typeof IntersectionObserver === "undefined" ||
			reducedMotion.value ||
			!targetRef.value
		) {
			revealState.value = "ready";
			return;
		}

		const el = targetRef.value;
		revealState.value = "pending";

		observer = new IntersectionObserver(
			(entries) => {
				const visible = entries.some(
					(entry) =>
						entry.isIntersecting ||
						entry.boundingClientRect.top < window.innerHeight,
				);
				if (visible) {
					triggerReveal();
				}
			},
			{
				threshold: options.threshold ?? 0.08,
				rootMargin: options.rootMargin ?? "0px 0px -16px 0px",
			},
		);
		observer.observe(el);
	});

	onBeforeUnmount(() => {
		disconnect();
	});

	return {
		revealState,
	};
}
