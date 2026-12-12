import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const extensionDir = new URL("../extension/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", extensionDir), "utf8"));

function referencedFiles() {
  return [
    ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
    manifest.action?.default_popup,
    manifest.options_ui?.page,
    manifest.background?.service_worker
  ].filter(Boolean);
}

test("manifest references only files that exist", () => {
  const files = referencedFiles();
  assert.ok(files.length > 0, "manifest references no files");
  for (const file of files) {
    assert.ok(existsSync(new URL(file, extensionDir)), `missing ${file}`);
  }
});

test("the remove command is declared without a suggested key, keeping suggestions within Chrome's limit of four", () => {
  const commands = manifest.commands ?? {};
  assert.ok(commands["quadrant-remove"], "quadrant-remove command missing");
  assert.equal(commands["quadrant-remove"].suggested_key, undefined);
  const suggested = Object.values(commands).filter((command) => command.suggested_key);
  assert.ok(suggested.length <= 4, `${suggested.length} suggested keys`);
});

test("manifest asks only for the permissions the extension uses", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["activeTab", "contextMenus", "storage", "tabGroups"]);
});
