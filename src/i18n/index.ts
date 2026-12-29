import { computed } from "vue";
import { createI18n } from "vue-i18n";
import { enMessages } from "./locales/en";
import { itMessages, type MessageSchema } from "./locales/it";

export type AppLocale = "it" | "en";

export const LOCALE_STORAGE_KEY = "pgv-locale";

const isValidLocale = (value: unknown): value is AppLocale =>
	value === "it" || value === "en";

const readInitialLocale = (): AppLocale => {
	if (typeof window === "undefined") return "it";
	try {
		const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
		if (isValidLocale(saved)) return saved;
	} catch {
		// Ignora storage non disponibile
	}
	return "it";
};

const syncDocumentLang = (locale: AppLocale): void => {
	if (typeof document !== "undefined") {
		document.documentElement.lang = locale;
	}
};

const initialLocale = readInitialLocale();
syncDocumentLang(initialLocale);

export const i18n = createI18n<[MessageSchema], AppLocale, false>({
	legacy: false,
	locale: initialLocale,
	fallbackLocale: "it",
	messages: {
		it: itMessages,
		en: enMessages,
	},
});

export const currentLocale = computed<AppLocale>(
	() => i18n.global.locale.value as AppLocale,
);

export const setLocale = (next: AppLocale): void => {
	if (!isValidLocale(next)) return;
	if (i18n.global.locale.value !== next) {
		i18n.global.locale.value = next;
	}
	syncDocumentLang(next);
	if (typeof window !== "undefined") {
		try {
			window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
		} catch {
			// Ignora errori di quota o storage non disponibile
		}
	}
};

export const tGlobal = (
	key: string,
	params?: Record<string, unknown>,
): string => {
	// Legge il ref locale reattivo così i computed() si ri-valutano al cambio lingua
	void i18n.global.locale.value;
	if (params) {
		return (i18n.global.t as (k: string, p: Record<string, unknown>) => string)(
			key,
			params,
		);
	}
	return (i18n.global.t as (k: string) => string)(key);
};
