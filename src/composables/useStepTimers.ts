import { onBeforeUnmount } from "vue";

export function useStepTimers() {
	const activeTimers = new Set<ReturnType<typeof setTimeout>>();
	const activeRafs = new Set<number>();

	const scheduleTimer = (fn: () => void, ms: number) => {
		const id = setTimeout(() => {
			activeTimers.delete(id);
			fn();
		}, ms);
		activeTimers.add(id);
		return id;
	};

	const scheduleRaf = (fn: () => void) => {
		if (typeof requestAnimationFrame === "undefined") {
			fn();
			return -1;
		}
		const id = requestAnimationFrame(() => {
			activeRafs.delete(id);
			fn();
		});
		activeRafs.add(id);
		return id;
	};

	const clearAll = () => {
		for (const id of activeTimers) {
			clearTimeout(id);
		}
		activeTimers.clear();
		for (const id of activeRafs) {
			if (typeof cancelAnimationFrame !== "undefined") {
				cancelAnimationFrame(id);
			}
		}
		activeRafs.clear();
	};

	onBeforeUnmount(() => {
		clearAll();
	});

	return {
		scheduleTimer,
		scheduleRaf,
		clearAll,
	};
}
