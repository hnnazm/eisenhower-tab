// Builds the Chrome Web Store upload: the committed extension/ folder, zipped
// with manifest.json at its root, in dist/release/. That folder holds only
// this package, because a release uploads everything in it.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const root = git("rev-parse", "--show-toplevel");
const { name } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
// The version is read from the same commit the package is built from.
const { version } = JSON.parse(git("show", "HEAD:extension/manifest.json"));

const releaseDir = join(root, "dist", "release");
const zip = join(releaseDir, `${name}-${version}.zip`);
rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
git("archive", "--format=zip", "--output", zip, "HEAD:extension");
console.log(relative(root, zip));
