import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));

const readJson = async (path) =>
  JSON.parse(await readFile(resolve(root, path), "utf8"));

const flatten = (value, prefix = "", result = new Map()) => {
  if (typeof value === "string" && value.trim()) {
    result.set(prefix, value);
  } else if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, result);
    }
  } else {
    throw new Error(`Invalid translation: ${prefix}`);
  }
  return result;
};

const manifest = await readJson("system.json");

const base = manifest.languages.find((language) => language.lang === "en");

if (!base) throw new Error("Missing English base language");
const english = flatten(await readJson(base.path));
const placeholders = (text) =>
  [...new Set(text.match(/\{[^{}]+\}/g) ?? [])].sort().join("|");
const errors = [];

for (const language of manifest.languages) {
  if (language.lang === "en") continue;
  const translated = flatten(await readJson(language.path));

  for (const [key, value] of english) {
    if (!translated.has(key)) errors.push(`${language.lang}: missing ${key}`);
    else if (placeholders(value) !== placeholders(translated.get(key))) {
      errors.push(`${language.lang}: mismatched placeholders in ${key}`);
    }
  }

  for (const key of translated.keys()) {
    if (!english.has(key)) errors.push(`${language.lang}: extra ${key}`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.info(
    `i18n OK: ${english.size} keys, ${manifest.languages.length} languages`,
  );
}
