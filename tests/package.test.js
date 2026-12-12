import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { inflateRawSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/package.js", import.meta.url));

// A throwaway repository shaped like this one, with the given files committed.
// A file given as null is left out.
function repository(t, files) {
  const root = mkdtempSync(join(tmpdir(), "package-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const all = { "package.json": JSON.stringify({ name: "tab-matrix" }), LICENSE: "MIT License\n", ...files };
  write(root, Object.fromEntries(Object.entries(all).filter(([, content]) => content !== null)));
  const git = (...args) =>
    execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], { cwd: root });
  git("init", "--quiet");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "fixture");
  return root;
}

function write(root, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
}

function runPackage(root, ...args) {
  return execFileSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8", stdio: "pipe" });
}

// A run that is expected to fail: its exit status and what it printed to stderr.
function refusal(root, ...args) {
  const { status, stderr } = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8" });
  return { status, stderr };
}

const manifest = (version) => JSON.stringify({ manifest_version: 3, name: "Fixture", version });

// The files in a zip archive and their text, read through its central
// directory. Entries are stored (method 0) or deflated (method 8).
function zipFiles(path) {
  const zip = readFileSync(path);
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(offset + 10);
    const size = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const local = zip.readUInt32LE(offset + 42);
    const name = zip.toString("utf8", offset + 46, offset + 46 + nameLength);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    if (!name.endsWith("/")) files.set(name, (method === 8 ? inflateRawSync(data) : data).toString("utf8"));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

const zipEntries = (path) => [...zipFiles(path).keys()].sort();

const releaseFiles = (root) => readdirSync(join(root, "dist", "release"));

test("the package holds the committed extension, with manifest.json at its root", (t) => {
  const root = repository(t, {
    "extension/manifest.json": manifest("1.2.3"),
    "extension/popup/popup.html": "<!DOCTYPE html>",
    "tests/popup.test.js": "",
    "README.md": ""
  });

  runPackage(root);

  const [zip] = releaseFiles(root);
  assert.deepEqual(zipEntries(join(root, "dist", "release", zip)), ["LICENSE", "manifest.json", "popup/popup.html"]);
});

test("the package is named after the manifest's version", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("2.0.1") });

  const output = runPackage(root);

  assert.deepEqual(releaseFiles(root), ["tab-matrix-2.0.1.zip"]);
  assert.match(output, /dist\/release\/tab-matrix-2\.0\.1\.zip/);
});

test("files that aren't committed stay out of the package", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0"), "extension/popup.js": "committed();" });
  write(root, { "extension/notes.txt": "scratch", "extension/popup.js": "edited();" });

  runPackage(root);

  const zip = join(root, "dist", "release", "tab-matrix-1.0.0.zip");
  assert.deepEqual(zipEntries(zip), ["LICENSE", "manifest.json", "popup.js"]);
  assert.equal(zipFiles(zip).get("popup.js"), "committed();");
});

test("the release folder holds only the current package", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0") });
  write(root, { "dist/release/tab-matrix-0.9.0.zip": "an older build" });

  runPackage(root);

  assert.deepEqual(releaseFiles(root), ["tab-matrix-1.0.0.zip"]);
});

test("a tag that doesn't match the manifest version is refused", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0") });

  const { status, stderr } = refusal(root, "--tag", "v1.0.1");

  assert.equal(status, 1);
  assert.match(stderr, /v1\.0\.1 doesn't match manifest\.json's version 1\.0\.0/);
  assert.equal(existsSync(join(root, "dist")), false, "nothing is packaged");
});

test("the release notes are the version's CHANGELOG section", (t) => {
  const changelog = [
    "# Changelog",
    "",
    "## [1.1.0] - 2027-01-04",
    "",
    "- Sort tabs by last visit.",
    "",
    "## [1.0.0] - 2026-12-12",
    "",
    "### Added",
    "",
    "- The dashboard opens on every new tab.",
    "",
    "## [0.9.0] - 2026-11-30",
    "",
    "- A beta for testers.",
    ""
  ].join("\n");
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0"), "CHANGELOG.md": changelog });

  runPackage(root, "--tag", "v1.0.0");

  assert.equal(
    readFileSync(join(root, "dist", "release-notes.md"), "utf8"),
    "### Added\n\n- The dashboard opens on every new tab.\n"
  );
  assert.deepEqual(releaseFiles(root), ["tab-matrix-1.0.0.zip"], "the notes aren't uploaded as an asset");
});

test("a release without a CHANGELOG section for its version is refused", async (t) => {
  for (const [situation, files] of [
    ["no section", { "CHANGELOG.md": "# Changelog\n\n## [0.9.0] - 2026-11-30\n\n- A beta.\n" }],
    ["an empty section", { "CHANGELOG.md": "# Changelog\n\n## [1.0.0] - 2026-12-12\n\n## [0.9.0]\n\n- A beta.\n" }],
    ["no CHANGELOG.md", {}]
  ]) {
    await t.test(situation, (t) => {
      const root = repository(t, { "extension/manifest.json": manifest("1.0.0"), ...files });

      const { status, stderr } = refusal(root, "--tag", "v1.0.0");

      assert.equal(status, 1);
      assert.match(stderr, /CHANGELOG\.md has no notes for 1\.0\.0/);
      assert.equal(existsSync(join(root, "dist")), false, "nothing is packaged");
    });
  }
});

test("the package carries the committed LICENSE at its root", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0"), LICENSE: "MIT License\n\nCopyright (c) Fixture\n" });
  write(root, { LICENSE: "an uncommitted edit\n" });

  runPackage(root);

  const zip = join(root, "dist", "release", "tab-matrix-1.0.0.zip");
  assert.deepEqual(zipEntries(zip), ["LICENSE", "manifest.json"]);
  assert.equal(zipFiles(zip).get("LICENSE"), "MIT License\n\nCopyright (c) Fixture\n");
});

test("packaging without a committed LICENSE is refused", (t) => {
  const root = repository(t, { "extension/manifest.json": manifest("1.0.0"), LICENSE: null });

  const { status, stderr } = refusal(root);

  assert.equal(status, 1);
  assert.match(stderr, /No LICENSE is committed/);
  assert.equal(existsSync(join(root, "dist")), false, "nothing is packaged");
});
