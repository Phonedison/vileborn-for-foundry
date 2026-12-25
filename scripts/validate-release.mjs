import assert from "node:assert/strict";
import { lstat, readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const json = async (path) => JSON.parse(await readFile(resolve(root, path), "utf8"));
const files = async (base, dir = "") => {
  const result = [];

  for (const entry of await readdir(join(base, dir), { withFileTypes: true })) {
    const name = dir ? `${dir}/${entry.name}` : entry.name;

    assert.ok(!entry.isSymbolicLink(), `Symbolic link: ${name}`);
    if (entry.isDirectory()) result.push(...(await files(base, name)));
    else {
      assert.ok(entry.isFile(), `Non-regular file: ${name}`);
      result.push(name);
    }
  }
  return result.sort();
};

const source = await json("public/system.json");
const manifest = await json("dist/system.json");
const pkg = await json("package.json");
const lock = await json("package-lock.json");

assert.equal(manifest.id, "vileborn");
assert.deepEqual(manifest, source);
assert.equal(manifest.version, pkg.version);
assert.equal(manifest.version, lock.version);
assert.equal(manifest.version, lock.packages[""].version);
assert.deepEqual(manifest.packs ?? [], []);
assert.deepEqual(manifest.relationships?.requires ?? [], []);
assert.deepEqual(manifest.esmodules, ["vileborn.mjs"]);
assert.deepEqual(manifest.styles, ["vileborn.css"]);

const publicFiles = await files(resolve(root, "public"));
for (const name of publicFiles) {
  assert.ok(
    /^(system\.json|lang\/[^/]+\.json|templates\/.+\.hbs|assets\/.+\.(svg|webp))$/.test(name),
    `Unexpected public file: ${name}`
  );

  assert.deepEqual(
    await readFile(resolve(root, "dist", name)),
    await readFile(resolve(root, "public", name)),
    `Stale public file: ${name}`
  );
}

for (const name of [...manifest.esmodules, ...manifest.styles]) {
  const info = await lstat(resolve(root, "dist", name));
  assert.ok(info.isFile() && info.size > 0, `Missing or empty runtime file: ${name}`);
}

for (const lang of manifest.languages) assert.ok(publicFiles.includes(lang.path), `Missing language: ${lang.path}`);
assert.deepEqual(
  await files(resolve(root, "dist")),
  [...publicFiles, ...manifest.esmodules, ...manifest.styles].sort(),
  "Unexpected or missing files in dist"
);

console.log(
  `Release OK: ${manifest.id} ${manifest.version}, ${publicFiles.length + 2} files, no mandatory modules or editorial packs`
);
