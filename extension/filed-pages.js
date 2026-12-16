// Which quadrant each page was filed in, kept so that groups Chrome restores
// without their names can be named again. Pages are kept as one-way
// fingerprints of their address, never the address itself, in storage that
// stays on this device. Only the most recently filed pages are kept.
const STORAGE_KEY = "filedPages";
const LIMIT = 500;

async function fingerprint(url) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function loadFiledPages() {
  const { [STORAGE_KEY]: entries = [] } = await chrome.storage.local.get(STORAGE_KEY);
  return new Map(entries);
}

// Pages are recorded from the extension's pages and its service worker alike,
// so each change reads, edits and saves the record under one Web Lock;
// otherwise two at once would each save over the other.
function changeFiledPages(change) {
  return navigator.locks.request("eisenhower-tab-matrix-filed-pages", async () => {
    const pages = await loadFiledPages();
    await change(pages);
    await chrome.storage.local.set({ [STORAGE_KEY]: [...pages].slice(-LIMIT) });
  });
}

export function rememberPages(urls, quadrantKey) {
  return changeFiledPages(async (pages) => {
    for (const url of urls) {
      // Deleting first moves a page filed again to the newest end.
      const id = await fingerprint(url);
      pages.delete(id);
      pages.set(id, quadrantKey);
    }
  });
}

export function forgetPages(urls) {
  return changeFiledPages(async (pages) => {
    for (const url of urls) pages.delete(await fingerprint(url));
  });
}

// The quadrant more than half the pages were filed in, or null.
export async function quadrantOfPages(urls) {
  const pages = await loadFiledPages();
  const counts = new Map();
  for (const url of urls) {
    const quadrantKey = pages.get(await fingerprint(url));
    if (quadrantKey) counts.set(quadrantKey, (counts.get(quadrantKey) ?? 0) + 1);
  }
  for (const [quadrantKey, count] of counts) {
    if (count > urls.length / 2) return quadrantKey;
  }
  return null;
}
