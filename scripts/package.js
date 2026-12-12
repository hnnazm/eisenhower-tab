// Builds the Chrome Web Store upload: the committed extension/ folder, zipped
// with manifest.json at its root next to the committed LICENSE, in
// dist/release/. That folder holds only
// this package, because a release uploads everything in it.
//
// With --tag vX.Y.Z, as a release passes it, the tag must name the manifest's
// version, and that version's CHANGELOG.md section becomes
// dist/release-notes.md.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: "pipe" }).trim();

function fail(message) {
  console.error(message);
  process.exit(1);
}

// A file's bytes as committed, or null if the commit doesn't have it.
function committedBytes(path) {
  try {
    return execFileSync("git", ["show", `HEAD:${path}`], { stdio: "pipe" });
  } catch {
    return null;
  }
}

// A file's text as committed, or "" if the commit doesn't have it.
function committed(path) {
  return committedBytes(path)?.toString("utf8").trim() ?? "";
}

// The body of a "## [1.2.3] - date" or "## 1.2.3" section, up to the next
// version's heading.
function changelogSection(changelog, version) {
  const lines = changelog.split("\n");
  const isHeading = (line) => line.startsWith("## ");
  const versionOf = (line) => line.slice(3).split(/\s/)[0].replace(/^\[|\]$/g, "");
  const start = lines.findIndex((line) => isHeading(line) && versionOf(line) === version);
  if (start < 0) return "";
  const end = lines.findIndex((line, index) => index > start && isHeading(line));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

const { tag } = parseArgs({ options: { tag: { type: "string" } } }).values;

const root = git("rev-parse", "--show-toplevel");
const { name } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
// The version is read from the same commit the package is built from.
const { version } = JSON.parse(git("show", "HEAD:extension/manifest.json"));

if (tag !== undefined && tag !== `v${version}`) {
  fail(`The tag ${tag} doesn't match manifest.json's version ${version}; expected v${version}.`);
}

const notes = tag === undefined ? null : changelogSection(committed("CHANGELOG.md"), version);
if (notes === "") {
  fail(`CHANGELOG.md has no notes for ${version}; add a "## [${version}]" section before releasing.`);
}

const license = committedBytes("LICENSE");
if (!license) {
  fail("No LICENSE is committed; the package must carry the license it is released under.");
}

const releaseDir = join(root, "dist", "release");
const zip = join(releaseDir, `${name}-${version}.zip`);
rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
// git archive adds files only from disk, so the committed LICENSE goes
// through a scratch copy.
const scratch = mkdtempSync(join(tmpdir(), "package-"));
writeFileSync(join(scratch, "LICENSE"), license);
git("archive", "--format=zip", "--output", zip, `--add-file=${join(scratch, "LICENSE")}`, "HEAD:extension");
rmSync(scratch, { recursive: true, force: true });
console.log(relative(root, zip));
if (notes !== null) {
  const notesFile = join(root, "dist", "release-notes.md");
  writeFileSync(notesFile, `${notes}\n`);
  console.log(relative(root, notesFile));
}
