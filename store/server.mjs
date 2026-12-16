// Serves the store-asset harness: static files from site/, the repository's
// extension/ and tests/ folders, and a stand-in for Chrome's favicon cache
// that draws a lettered icon per host.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

// The first prefix that matches a request picks the folder it is served from.
const roots = [
  ["/extension/", fileURLToPath(new URL("../extension/", import.meta.url))],
  ["/tests/", fileURLToPath(new URL("../tests/", import.meta.url))],
  ["/", fileURLToPath(new URL("site/", import.meta.url))]
];
const port = Number(process.argv[2] ?? 54700);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

function favicon(pageUrl) {
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  const hue = [...host].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
  const letter = host[0].toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="hsl(${hue} 55% 46%)"/><text x="16" y="22" font-family="system-ui,-apple-system,sans-serif" font-size="17" font-weight="600" text-anchor="middle" fill="#fff">${letter}</text></svg>`;
}

createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === "/_favicon/") {
    response.writeHead(200, { "content-type": types[".svg"] });
    response.end(favicon(url.searchParams.get("pageUrl") ?? "https://example.com"));
    return;
  }
  const pathname = decodeURIComponent(url.pathname).replace(/\/$/, "/index.html");
  const [prefix, root] = roots.find(([prefix]) => pathname.startsWith(prefix));
  const path = normalize(join(root, pathname.slice(prefix.length)));
  if (!path.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(path);
    response.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/`));
