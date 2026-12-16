import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { installFakeChrome } from "./fake-chrome.js";
import { quadrantOfPages, rememberPages } from "../extension/filed-pages.js";

beforeEach(() => {
  installFakeChrome();
});

// The dashboard or the popup can file a tab while the background records
// another tab's new page.
test("pages recorded at the same moment are all kept", async () => {
  await Promise.all([
    rememberPages(["https://a.example/"], "do"),
    rememberPages(["https://b.example/"], "schedule")
  ]);

  assert.equal(await quadrantOfPages(["https://a.example/"]), "do");
  assert.equal(await quadrantOfPages(["https://b.example/"]), "schedule");
});

test("the record keeps only the newest 500 pages", async () => {
  const others = Array.from({ length: 498 }, (_, index) => `https://page-${index}.example/`);
  await rememberPages(["https://kept.example/", "https://dropped.example/"], "do");
  await rememberPages(others, "schedule");
  await rememberPages(["https://kept.example/"], "do");

  await rememberPages(["https://newest.example/"], "schedule");

  assert.equal(await quadrantOfPages(["https://kept.example/"]), "do");
  assert.equal(await quadrantOfPages(["https://dropped.example/"]), null);
  assert.equal(await quadrantOfPages([others[0]]), "schedule");
  assert.equal(await quadrantOfPages(["https://newest.example/"]), "schedule");
});

test("the record holds no page addresses", async () => {
  await rememberPages(["https://intranet.example.com/reviews/salary?id=42"], "do");

  const stored = JSON.stringify(await chrome.storage.local.get(null));

  for (const part of ["intranet", "example", "reviews", "salary"]) assert.doesNotMatch(stored, new RegExp(part));
  assert.equal(await quadrantOfPages(["https://intranet.example.com/reviews/salary?id=42"]), "do");
});
