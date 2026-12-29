import { computed } from "vue";
import {
	currentLocale,
	setLocale as setGlobalLocale,
	type AppLocale,
} from "../i18n";

export type { AppLocale };

export function useLocale() {
	const isItalian = computed(() => currentLocale.value === "it");
	const isEnglish = computed(() => currentLocale.value === "en");

	const setLocale = (next: AppLocale) => {
		setGlobalLocale(next);
	};

	const toggleLocale = () => {
		setGlobalLocale(currentLocale.value === "it" ? "en" : "it");
	};

	return {
		locale: currentLocale,
		isItalian,
		isEnglish,
		setLocale,
		toggleLocale,
	};
}
