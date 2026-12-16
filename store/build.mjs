// Wraps each extension page for the harness: relative URLs resolve against the
// real extension files, node:fs maps to the browser shim, and the fake chrome
// API is installed before the page's own script runs.
import { readFileSync, writeFileSync } from "node:fs";

for (const page of ["dashboard", "popup", "options"]) {
  const html = readFileSync(new URL(`../extension/${page}/${page}.html`, import.meta.url), "utf8");
  const head = [
    `<base href="/extension/${page}/" />`,
    `<script type="importmap">{"imports":{"node:fs":"/harness/fs-shim.js"}}</script>`
  ].join("\n  ");
  const wrapped = html
    .replace("<head>", `<head>\n  ${head}`)
    .replace(/(\s*)<script type="module" src="/, `$1<script type="module" src="/harness/setup.js"></script>$1<script type="module" src="`);
  if (!wrapped.includes("/harness/setup.js")) throw new Error(`${page}: no module script to precede`);
  writeFileSync(new URL(`site/harness/${page}.html`, import.meta.url), wrapped);
  console.log(`site/harness/${page}.html`);
}
