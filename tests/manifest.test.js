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
    manifest.chrome_url_overrides?.newtab,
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

// The local files a page loads: stylesheets, scripts and icons.
function pageReferences(page) {
  const html = readFileSync(new URL(page, extensionDir), "utf8");
  return [...html.matchAll(/<(?:link|script|img)\b[^>]*?\b(?:href|src)="([^"]+)"/g)]
    .map(([, reference]) => reference)
    .filter((reference) => !/^[a-z]+:/i.test(reference));
}

test("every file a page links to exists", () => {
  const pages = [manifest.action.default_popup, manifest.options_ui.page, manifest.chrome_url_overrides.newtab];
  for (const page of pages) {
    const references = pageReferences(page);
    assert.ok(references.length > 0, `${page} links to nothing`);
    for (const reference of references) {
      assert.ok(existsSync(new URL(reference, new URL(page, extensionDir))), `${page} links to missing ${reference}`);
    }
  }
});

test("no more than four commands suggest a key, Chrome's limit", () => {
  const suggesting = Object.values(manifest.commands ?? {}).filter((command) => command.suggested_key);
  assert.ok(suggesting.length <= 4, `${suggesting.length} commands suggest a key`);
});

test("opening the dashboard is a command of its own, suggesting Alt+Shift+0", () => {
  assert.ok(manifest.commands?.["open-dashboard"]?.description, "open-dashboard command missing");
  assert.equal(manifest.commands["open-dashboard"].suggested_key?.default, "Alt+Shift+0");
});

test("Eliminate gives its suggested key to the dashboard", () => {
  assert.equal(manifest.commands?.["quadrant-eliminate"]?.suggested_key, undefined);
});

test("the remove command is declared without a suggested key, keeping suggestions within Chrome's limit of four", () => {
  const commands = manifest.commands ?? {};
  assert.ok(commands["quadrant-remove"], "quadrant-remove command missing");
  assert.equal(commands["quadrant-remove"].suggested_key, undefined);
  const suggested = Object.values(commands).filter((command) => command.suggested_key);
  assert.ok(suggested.length <= 4, `${suggested.length} suggested keys`);
});

test("manifest asks only for the permissions the extension uses", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["contextMenus", "favicon", "storage", "tabGroups", "tabs"]);
});

test("the dashboard is Chrome's new tab page", () => {
  assert.equal(manifest.chrome_url_overrides?.newtab, "dashboard/dashboard.html");
});

// The first stable Chrome to offer each permission: 88 is Manifest V3 itself,
// 89 brought tab groups, and the favicon API left the canary channel in 104.
const PERMISSION_STABLE_SINCE = { tabs: 88, contextMenus: 88, storage: 88, tabGroups: 89, favicon: 104 };

test("the minimum Chrome version covers every permission the manifest asks for", () => {
  const minimum = Number(manifest.minimum_chrome_version);
  for (const permission of manifest.permissions) {
    const since = PERMISSION_STABLE_SINCE[permission];
    assert.ok(since, `${permission}: add the Chrome version it became stable in`);
    assert.ok(minimum >= since, `${permission} needs Chrome ${since}, but the minimum is ${minimum}`);
  }
});
