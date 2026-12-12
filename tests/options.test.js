import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { installFakeChrome } from "./fake-chrome.js";

const extensionDir = new URL("../extension/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", extensionDir), "utf8"));

let fake;
let instance = 0;

beforeEach(() => {
  fake = installFakeChrome();
});

// The fake's API calls settle on setImmediate, so polling on it is deterministic.
async function until(predicate, description) {
  for (let i = 0; i < 500; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`timed out waiting for ${description}`);
}

// Opens the options page the manifest declares and waits for its fields.
async function openOptions() {
  const pageUrl = new URL(manifest.options_ui.page, extensionDir);
  const { document } = new JSDOM(readFileSync(pageUrl, "utf8")).window;
  globalThis.document = document;
  instance += 1;
  await import(`${new URL("options.js", pageUrl).href}?instance=${instance}`);
  await until(() => document.querySelectorAll("#label-fields input").length === 4, "label fields");
  return document;
}

function labelInput(document, key) {
  return document.getElementById(`label-${key}`);
}

test("shows saved labels, with the defaults as placeholders", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });

  const document = await openOptions();

  assert.equal(labelInput(document, "do").value, "Today");
  assert.equal(labelInput(document, "schedule").value, "");
  assert.equal(labelInput(document, "schedule").placeholder, "📅 Schedule");
  assert.equal(document.querySelector('label[for="label-schedule"]').textContent, "Important, Not Urgent");
});

async function save(document) {
  const status = document.getElementById("status");
  status.textContent = "";
  document.querySelector('#labels button[type="submit"]').click();
  await until(() => status.textContent !== "", "a status message");
  return status;
}

async function storedLabels() {
  return (await fake.chrome.storage.sync.get("labels")).labels;
}

test("saving stores only the labels that differ from their defaults", async () => {
  await fake.chrome.storage.sync.set({ labels: { schedule: "Later" } });
  const document = await openOptions();
  labelInput(document, "do").value = "  Today ";
  labelInput(document, "schedule").value = "";
  labelInput(document, "delegate").value = "👥 Delegate";

  const status = await save(document);

  assert.equal(status.textContent, "Saved");
  assert.deepEqual(await storedLabels(), { do: "Today" });
});

test("two quadrants can't end up with the same label", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  const document = await openOptions();
  labelInput(document, "do").value = "📅 Schedule";

  const status = await save(document);

  assert.equal(status.textContent, "Two quadrants can't share the label \"📅 Schedule\".");
  assert.ok(status.classList.contains("error"));
  assert.deepEqual(await storedLabels(), { do: "Today" });
});

test("swapping two labels is allowed", async () => {
  const document = await openOptions();
  labelInput(document, "do").value = "📅 Schedule";
  labelInput(document, "schedule").value = "🔥 Do Now";

  const status = await save(document);

  assert.equal(status.textContent, "Saved");
  assert.deepEqual(await storedLabels(), { do: "📅 Schedule", schedule: "🔥 Do Now" });
});

test("reset to defaults clears every saved label", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today", eliminate: "Never" } });
  const document = await openOptions();
  const status = document.getElementById("status");

  document.getElementById("reset").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Reset to defaults");
  assert.equal(await storedLabels(), undefined);
  assert.equal(labelInput(document, "do").value, "");
  assert.equal(labelInput(document, "eliminate").value, "");
});

test("a failed save is reported as an error", async () => {
  const document = await openOptions();
  labelInput(document, "do").value = "Today";
  fake.failNext("storage.sync.set", new Error("MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded"));

  const status = await save(document);

  assert.equal(status.textContent, "MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded");
  assert.ok(status.classList.contains("error"));
});
