import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

const readJson = async (path) =>
  JSON.parse(await readFile(resolve(root, path), "utf8"));

const flatten = (value, prefix = "", result = new Map()) => {
  if (typeof value === "string" && value.trim()) result.set(prefix, value);
  else if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value))
      flatten(child, prefix ? `${prefix}.${key}` : key, result);
  } else throw new Error(`Invalid translation: ${prefix}`);
  return result;
};

const manifest = await readJson("public/system.json");

const base = manifest.languages.find((language) => language.lang === "en");

if (!base) throw new Error("Missing English base language");

const english = flatten(await readJson(`public/${base.path}`));

const errors = [];

const placeholders = (text) =>
  [...new Set(text.match(/\{[^{}]+\}/g) ?? [])].sort().join("|");

for (const language of manifest.languages) {
  const translated = flatten(await readJson(`public/${language.path}`));

  for (const [key, value] of english) {
    if (!translated.has(key)) errors.push(`${language.lang}: missing ${key}`);
    else if (placeholders(value) !== placeholders(translated.get(key)))
      errors.push(`${language.lang}: mismatched placeholders in ${key}`);
  }

  for (const key of translated.keys())
    if (!english.has(key)) errors.push(`${language.lang}: extra ${key}`);
}

const scan = async (dir) => {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);

    if (entry.isDirectory()) await scan(path);
    else if (/\.(ts|hbs)$/.test(entry.name)) {
      const source = await readFile(path, "utf8");

      for (const match of source.matchAll(
        /["'](VILEBORN(?:\.[A-Za-z][A-Za-z0-9]*)+)["']/g,
      ))
        if (!english.has(match[1])) errors.push(`${path}: missing ${match[1]}`);
    }
  }
};

await scan(resolve(root, "src"));

await scan(resolve(root, "public/templates"));

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else
  console.info(
    `i18n OK: ${english.size} keys, ${manifest.languages.length} languages`,
  );
