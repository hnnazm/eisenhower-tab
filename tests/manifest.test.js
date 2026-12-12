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
