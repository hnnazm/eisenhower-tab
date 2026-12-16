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
  const { document } = new JSDOM(readFileSync(pageUrl, "utf8"), { pretendToBeVisual: true }).window;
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

function shortcutRows(document) {
  return [...document.querySelectorAll("#shortcuts tbody tr")].map((row) =>
    [...row.cells].map((cell) => cell.textContent)
  );
}

test("lists each action with its shortcut, or \"Not set\"", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  fake.setShortcut("quadrant-delegate", "");
  const document = await openOptions();
  await until(() => shortcutRows(document).length > 0, "shortcut rows");

  assert.deepEqual(shortcutRows(document), [
    ["Today", "Alt+Shift+1"],
    ["📅 Schedule", "Alt+Shift+2"],
    ["👥 Delegate", "Not set"],
    ["🗑️ Eliminate", "Not set"],
    ["Remove from quadrant", "Not set"],
    ["Open the dashboard", "Alt+Shift+0"],
    ["Open the popup", "Not set"]
  ]);
});

test("the shortcuts table shows bound shortcuts as keycaps", async () => {
  fake.setShortcut("quadrant-delegate", "");
  const document = await openOptions();
  await until(() => shortcutRows(document).length > 0, "shortcut rows");

  const keycaps = [...document.querySelectorAll("#shortcuts tbody tr")].map(
    (row) => row.cells[1].querySelector("kbd")?.textContent ?? null
  );
  assert.deepEqual(keycaps.slice(0, 6), ["Alt+Shift+1", "Alt+Shift+2", null, null, null, "Alt+Shift+0"]);
});

test("\"Change shortcuts\" opens Chrome's shortcuts page", async () => {
  const document = await openOptions();

  document.getElementById("change-shortcuts").click();
  await until(() => fake.openedUrls().length > 0, "a new tab");

  assert.deepEqual(fake.openedUrls(), ["chrome://extensions/shortcuts"]);
});

test("shortcuts refresh when you come back to the page", async () => {
  const document = await openOptions();
  await until(() => shortcutRows(document).length > 0, "shortcut rows");

  fake.setShortcut("quadrant-remove", "Alt+Shift+0");
  document.dispatchEvent(new document.defaultView.Event("visibilitychange"));
  await until(() => shortcutRows(document)[4][1] !== "Not set", "refreshed shortcuts");

  assert.deepEqual(shortcutRows(document)[4], ["Remove from quadrant", "Alt+Shift+0"]);
});

test("the shortcut list follows saved label changes", async () => {
  const document = await openOptions();
  await until(() => shortcutRows(document).length > 0, "shortcut rows");
  labelInput(document, "do").value = "Focus";

  await save(document);
  await until(() => shortcutRows(document)[0][0] !== "🔥 Do Now", "relabelled shortcuts");

  assert.deepEqual(shortcutRows(document)[0], ["Focus", "Alt+Shift+1"]);
});

function jumpKeysInput(document) {
  return document.getElementById("jump-keys");
}

test("shows the saved jump keys, with the home row as the placeholder", async () => {
  await fake.chrome.storage.sync.set({ jumpKeys: "jkl" });

  const document = await openOptions();

  assert.equal(jumpKeysInput(document).value, "jkl");
  assert.equal(jumpKeysInput(document).placeholder, "asdfghjkl");
  assert.equal(document.querySelector('label[for="jump-keys"]').textContent, "Keys");
});

async function saveJumpKeys(document, value) {
  jumpKeysInput(document).value = value;
  const status = document.getElementById("jump-keys-status");
  status.textContent = "";
  document.querySelector('#jump-keys-form button[type="submit"]').click();
  await until(() => status.textContent !== "", "a status message");
  return status;
}

async function storedJumpKeys() {
  return (await fake.chrome.storage.sync.get("jumpKeys")).jumpKeys;
}

test("saving jump keys stores them lowercase, without spaces", async () => {
  const document = await openOptions();

  const status = await saveJumpKeys(document, " J K L ");

  assert.equal(status.textContent, "Saved");
  assert.equal(await storedJumpKeys(), "jkl");
  assert.equal(jumpKeysInput(document).value, "jkl");
});

test("blank or default jump keys aren't stored, so they keep following the default", async () => {
  for (const value of ["", "  ", "ASDFGHJKL"]) {
    await fake.chrome.storage.sync.set({ jumpKeys: "jkl" });
    const document = await openOptions();

    const status = await saveJumpKeys(document, value);

    assert.equal(status.textContent, "Saved", JSON.stringify(value));
    assert.equal(await storedJumpKeys(), undefined, JSON.stringify(value));
    assert.equal(jumpKeysInput(document).value, "", JSON.stringify(value));
  }
});

test("Reset to default clears the saved jump keys", async () => {
  await fake.chrome.storage.sync.set({ jumpKeys: "jkl", labels: { do: "Today" } });
  const document = await openOptions();
  const status = document.getElementById("jump-keys-status");

  document.getElementById("jump-keys-reset").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Reset to default");
  assert.equal(await storedJumpKeys(), undefined);
  assert.equal(jumpKeysInput(document).value, "");
  assert.deepEqual(await storedLabels(), { do: "Today" }, "the labels are kept");
});

test("jump keys that break the rules are refused and nothing is stored", async () => {
  const cases = [
    ["a", "Use at least 2 keys."],
    ["asda", "Each key can only be used once: A."],
    ["asS", "Each key can only be used once: S."],
    ["as;", 'Use letters and digits only, not ";".']
  ];
  for (const [value, message] of cases) {
    await fake.chrome.storage.sync.set({ jumpKeys: "jkl" });
    const document = await openOptions();

    const status = await saveJumpKeys(document, value);

    assert.equal(status.textContent, message, value);
    assert.ok(status.classList.contains("error"), value);
    assert.equal(await storedJumpKeys(), "jkl", value);
    assert.equal(jumpKeysInput(document).value, value, `${value}: the field keeps what was typed`);
  }
});

test("jump keys may be letters and digits from any script", async () => {
  const document = await openOptions();

  const status = await saveJumpKeys(document, "ФЫВА12");

  assert.equal(status.textContent, "Saved");
  assert.equal(await storedJumpKeys(), "фыва12");
});

test("a failed jump keys save is reported as an error", async () => {
  const document = await openOptions();
  fake.failNext("storage.sync.set", new Error("MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded"));

  const status = await saveJumpKeys(document, "jkl");

  assert.equal(status.textContent, "MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded");
  assert.ok(status.classList.contains("error"));
});
