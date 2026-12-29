import path from "node:path";
import { pathToFileURL } from "node:url";

const NAMESPACES = [
	"common",
	"nav",
	"roadmap",
	"lesson",
	"whiteboard",
	"lab",
	"visualizers",
	"sqlErrors",
];

// Technical tokens / SQL expressions intentionally identical in IT and EN
const IDENTICAL_VALUE_ALLOWLIST = new Set([
	"Postgres Visualizer",
	"Roadmap",
	"PGlite WASM Ready",
	"PGlite",
	"SQL Editor",
	"Hint",
	"Match",
	"NULL",
	"Default",
	"bucket",
	"r.",
	"+ INSERTED",
	"~ UPDATED",
	"- DELETED",
	"Step {step}",
	"SQLSTATE {code}",
	"CROSS JOIN",
	"LEFT JOIN",
	"RIGHT JOIN",
	"FULL JOIN",
	"INNER JOIN",
	"Step 1 · FROM",
	"Step 2 · JOIN",
	"Step 3 · WHERE",
	"Step 4 · GROUP BY",
	"Step 6 · HAVING",
	"Step 7 · SELECT",
	"Step 8 · ORDER BY",
	"Step 9 · LIMIT",
	"Step 1–2 · FROM + JOIN",
	"Step 7–9 · SELECT / ORDER BY / LIMIT",
	"Leader: #{id} · {agent}",
	"Max {count}",
	"{count} ok",
	"{count} ok (-{excluded})",
	"Schema: {name}",
	"Default: {before} → {after}",
	"Step 3 ·",
]);

const flattenMessages = (obj, prefix = "", out = new Map()) => {
	for (const [key, value] of Object.entries(obj)) {
		const fullKey = prefix ? `${prefix}.${key}` : key;
		if (value !== null && typeof value === "object" && !Array.isArray(value)) {
			flattenMessages(value, fullKey, out);
		} else {
			out.set(fullKey, value);
		}
	}
	return out;
};

const stripEscapedLiterals = (str) => str.replace(/\{'[^']*'\}/g, "");

const extractPlaceholders = (str) => {
	const cleaned = stripEscapedLiterals(str);
	const matches = cleaned.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
	return [...new Set(matches)].sort();
};

const findUnescapedSpecialChars = (str) => {
	const cleaned = stripEscapedLiterals(str);
	const issues = [];
	if (cleaned.includes("@")) {
		issues.push("unescaped '@' (use {'@'} in vue-i18n)");
	}
	if (cleaned.includes("|")) {
		issues.push("unescaped '|' (use {'|'} in vue-i18n)");
	}
	const withoutValidPlaceholders = cleaned.replace(/\{[a-zA-Z0-9_]+\}/g, "");
	if (
		withoutValidPlaceholders.includes("{") ||
		withoutValidPlaceholders.includes("}")
	) {
		issues.push("unbalanced or malformed '{' / '}'");
	}
	return issues;
};

const loadNamespace = async (locale, ns) => {
	const filePath = path.resolve(
		process.cwd(),
		"src/i18n/locales",
		locale,
		`${ns}.ts`,
	);
	const mod = await import(pathToFileURL(filePath).href);
	return mod.default;
};

const main = async () => {
	const errors = [];
	const counts = [];
	let totalKeys = 0;

	for (const ns of NAMESPACES) {
		const itObj = await loadNamespace("it", ns);
		const enObj = await loadNamespace("en", ns);

		const itFlat = flattenMessages(itObj, ns);
		const enFlat = flattenMessages(enObj, ns);

		counts.push({ ns, count: itFlat.size });
		totalKeys += itFlat.size;

		for (const [key, itVal] of itFlat.entries()) {
			if (!enFlat.has(key)) {
				errors.push(`[MISSING EN] ${key}`);
				continue;
			}
			const enVal = enFlat.get(key);

			if (typeof itVal !== "string" || itVal.trim() === "") {
				errors.push(`[EMPTY IT] ${key}`);
			}
			if (typeof enVal !== "string" || enVal.trim() === "") {
				errors.push(`[EMPTY EN] ${key}`);
			}

			if (typeof itVal === "string" && typeof enVal === "string") {
				const itPh = extractPlaceholders(itVal);
				const enPh = extractPlaceholders(enVal);
				if (itPh.join(",") !== enPh.join(",")) {
					errors.push(
						`[PLACEHOLDER MISMATCH] ${key} — IT:[${itPh.join(", ")}] vs EN:[${enPh.join(", ")}]`,
					);
				}

				for (const issue of findUnescapedSpecialChars(itVal)) {
					errors.push(`[SPECIAL CHAR IT] ${key} — ${issue}`);
				}
				for (const issue of findUnescapedSpecialChars(enVal)) {
					errors.push(`[SPECIAL CHAR EN] ${key} — ${issue}`);
				}

				if (
					itVal.trim() === enVal.trim() &&
					!IDENTICAL_VALUE_ALLOWLIST.has(itVal.trim())
				) {
					errors.push(
						`[UNTRANSLATED EN] ${key} — identical to IT: "${enVal}"`,
					);
				}
			}
		}

		for (const key of enFlat.keys()) {
			if (!itFlat.has(key)) {
				errors.push(`[EXTRA EN] ${key}`);
			}
		}
	}

	if (errors.length > 0) {
		console.error(`\n❌ i18n check failed with ${errors.length} error(s):\n`);
		for (const err of errors) {
			console.error(`  - ${err}`);
		}
		process.exit(1);
	}

	console.log("✅ i18n check passed — 100% IT/EN parity verified:");
	for (const { ns, count } of counts) {
		console.log(`   · ${ns.padEnd(12)} ${count} keys`);
	}
	console.log(`   · TOTAL        ${totalKeys} keys\n`);
};

main().catch((err) => {
	console.error("❌ i18n check crashed:", err);
	process.exit(1);
});
