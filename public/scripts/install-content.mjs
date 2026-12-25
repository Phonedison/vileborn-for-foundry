const PACKS = Object.freeze({
  "vileborn-core-origins": "Item",
  "vileborn-core-heritages": "Item",
  "vileborn-core-abilities": "Item",
  "vileborn-core-gifts": "Item",
  "vileborn-core-challenges": "Actor",
  "vileborn-core-setting": "JournalEntry",
});

const ITEM_PACK_TYPES = Object.freeze({
  "vileborn-core-origins": "origin",
  "vileborn-core-heritages": "heritage",
  "vileborn-core-abilities": "ability",
  "vileborn-core-gifts": "gift",
});

const PREFIX = "core-pt-br-v1:";

const SYSTEM = "vileborn";

const entryKey = (entry) => PREFIX + entry.key;

const localize = (key) => game.i18n.localize(`VILEBORN.Catalog.${key}`);

const packLabel = (pack) => `Vileborn — ${pack.label[game.i18n.lang] ?? pack.label.en} (PT-BR)`;

let busy = false;

export const validateCatalog = (catalog) => {
  if (
    catalog?.schemaVersion !== 1 ||
    catalog.source?.book !== "core" ||
    catalog.source?.version !== "1.0" ||
    catalog.source?.language !== "pt-BR" ||
    !Array.isArray(catalog.packs) ||
    catalog.packs.length !== Object.keys(PACKS).length
  ) {
    throw new Error("Invalid Vileborn catalog schema");
  }
  const names = new Set(),
    ids = new Set(),
    keys = new Set();
  for (const pack of catalog.packs) {
    if (
      !Object.hasOwn(PACKS, pack.name) ||
      PACKS[pack.name] !== pack.type ||
      names.has(pack.name) ||
      !pack.label?.en ||
      !pack.label?.["pt-BR"] ||
      !Array.isArray(pack.entries)
    ) {
      throw new Error("Invalid Vileborn catalog pack");
    }
    names.add(pack.name);
    for (const entry of pack.entries) {
      const data = entry.data;
      if (
        !/^[a-z0-9-]+$/.test(entry.key ?? "") ||
        !/^[A-Za-z0-9]{16}$/.test(entry.id ?? "") ||
        ids.has(entry.id) ||
        keys.has(entry.key) ||
        typeof data?.name !== "string" ||
        !data.name.trim() ||
        (pack.type === "Item" &&
          (data.type !== ITEM_PACK_TYPES[pack.name] || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.system?.slug ?? ""))) ||
        (pack.type === "Actor" && data.type !== "challenge") ||
        (pack.type === "JournalEntry" && !Array.isArray(data.pages))
      ) {
        throw new Error(`Invalid Vileborn catalog entry: ${entry.key ?? "?"}`);
      }
      ids.add(entry.id);
      keys.add(entry.key);
    }
  }
  return catalog;
};

export const missingEntries = (entries, documents) => {
  return entries.filter((entry) => {
    const flag = entryKey(entry);
    const matched = documents.find(
      (doc) =>
        doc.getFlag?.(SYSTEM, "catalogKey") === flag ||
        (entry.data.system?.slug && doc.type === entry.data.type && doc.system?.slug === entry.data.system.slug)
    );
    const occupied = documents.find((doc) => doc.id === entry.id);
    if (occupied && occupied !== matched) throw new Error(`Vileborn catalog ID collision: ${entry.key}`);
    if (matched && entry.data.type && matched.type !== entry.data.type)
      throw new Error(`Vileborn catalog type collision: ${entry.key}`);
    return !matched;
  });
};

export const documentSource = (entry, type, folder = undefined) => {
  const data = structuredClone(entry.data);
  return {
    ...data,
    _id: entry.id,
    flags: { vileborn: { catalogKey: entryKey(entry) } },

    ownership: { default: type === "Item" ? 2 : 0 },
    ...(folder ? { folder } : {}),
  };
};

const ownership = (type) => ({
  PLAYER: type === "Item" ? "OBSERVER" : "NONE",
  TRUSTED: type === "Item" ? "OBSERVER" : "NONE",
  ASSISTANT: type === "Item" ? "OBSERVER" : "NONE",
  GAMEMASTER: "OWNER",
});

const installPack = async (definition) => {
  let pack = game.packs.get(`world.${definition.name}`);
  const createdPack = !pack;
  if (!pack) {
    pack = await foundry.documents.collections.CompendiumCollection.createCompendium({
      name: definition.name,
      label: packLabel(definition),
      type: definition.type,
    });

    await pack.configure({ ownership: ownership(definition.type) });
  }
  if (pack.documentName !== definition.type) throw new Error(localize("PackConflict"));
  if (
    definition.type !== "Item" &&
    ["PLAYER", "TRUSTED", "ASSISTANT"].some((role) => pack.ownership[role] !== "NONE")
  ) {
    throw new Error(`${localize("PrivatePack")} ${pack.title}`);
  }
  const documents = await pack.getDocuments();
  const missing = missingEntries(definition.entries, documents);
  const restoreLock = createdPack || pack.locked;
  try {
    if (missing.length) {
      if (pack.locked) await pack.configure({ locked: false });
      const created = await pack.documentClass.createDocuments(
        missing.map((entry) => documentSource(entry, definition.type)),
        { pack: pack.collection, keepId: true }
      );
      if (created.length !== missing.length) throw new Error(localize("Incomplete"));
    }
  } finally {
    if (pack.locked !== restoreLock) await pack.configure({ locked: restoreLock });
  }
  return { pack: pack.title, created: missing.length, skipped: definition.entries.length - missing.length };
};

const worldFolder = async (definition) => {
  const flag = PREFIX + definition.name;
  const existing = game.folders.contents.find(
    (folder) => folder.type === "Item" && folder.getFlag(SYSTEM, "catalogFolder") === flag
  );
  if (existing) return existing.id;
  const folder = await foundry.documents.Folder.create({
    name: packLabel(definition),
    type: "Item",
    flags: { vileborn: { catalogFolder: flag } },
  });
  if (!folder?.id) throw new Error(localize("Incomplete"));
  return folder.id;
};

const publishWorldItems = async (definition) => {
  const missing = missingEntries(definition.entries, game.items.contents);
  if (missing.length) {
    const folder = await worldFolder(definition);
    const created = await game.items.documentClass.createDocuments(
      missing.map((entry) => documentSource(entry, "Item", folder)),
      { keepId: true }
    );
    if (created.length !== missing.length) throw new Error(localize("Incomplete"));
  }
  return {
    pack: `${localize("WorldItems")} — ${packLabel(definition)}`,
    created: missing.length,
    skipped: definition.entries.length - missing.length,
  };
};

const chooseCatalog = async () => {
  const file = await foundry.applications.api.DialogV2.wait({
    window: { title: localize("SelectFile") },
    content: `<div class="form-group"><label for="vileborn-catalog-file">${localize("ChooseFile")}</label><input id="vileborn-catalog-file" type="file" name="catalog" accept=".json,application/json"></div>`,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "import",
        label: localize("Import"),
        default: true,
        callback: (_event, button) => button.form?.querySelector('input[name="catalog"]')?.files?.[0] ?? null,
      },
      { action: "cancel", label: localize("Cancel"), callback: () => null },
    ],
  });
  if (!file) return null;
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error(localize("LoadFailed"));
  }
};

export const installCoreContent = async ({ worldItems = false, catalog = undefined } = {}) => {
  if (!game.user?.isGM || game.system.id !== SYSTEM) throw new Error(localize("GMOnly"));
  if (busy) throw new Error(localize("Busy"));
  busy = true;
  try {
    const input = catalog ?? (await chooseCatalog());
    if (!input) return null;
    validateCatalog(input);
    const report = [];
    for (const definition of input.packs) report.push(await installPack(definition));
    if (worldItems) {
      for (const definition of input.packs.filter((pack) => pack.type === "Item"))
        report.push(await publishWorldItems(definition));
    }
    console.table(report);
    ui.notifications.info(localize("Installed"));
    return report;
  } finally {
    busy = false;
  }
};
