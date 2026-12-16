import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { installFakeChrome } from "./fake-chrome.js";
import { QUADRANTS } from "../extension/config.js";

const popupHtml = readFileSync(new URL("../extension/popup/popup.html", import.meta.url), "utf8");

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

// Opens a fresh popup against the current fake and waits for its first render.
async function openPopup() {
  const { document } = new JSDOM(popupHtml).window;
  globalThis.document = document;
  instance += 1;
  await import(`../extension/popup/popup.js?instance=${instance}`);
  const title = document.getElementById("current-tab-title");
  await until(() => title.textContent !== "Loading…", "first render");
  return document;
}

function quadrantButton(document, key) {
  return document.querySelector(`button.quadrant[data-key="${key}"]`);
}

test("shows a button for each quadrant with its tab count", async () => {
  const current = fake.addTab({ active: true });
  const other = fake.addTab();
  fake.addGroup({ tabIds: [current.id, other.id], title: "🔥 Do Now", color: "red" });

  const document = await openPopup();

  const buttons = [...document.querySelectorAll("button.quadrant")];
  assert.deepEqual(
    buttons.map((button) => [
      button.querySelector(".label").textContent,
      button.querySelector(".sub").textContent,
      button.querySelector(".count").textContent
    ]),
    [
      [QUADRANTS.do.title, QUADRANTS.do.subtitle, "2"],
      [QUADRANTS.schedule.title, QUADRANTS.schedule.subtitle, "0"],
      [QUADRANTS.delegate.title, QUADRANTS.delegate.subtitle, "0"],
      [QUADRANTS.eliminate.title, QUADRANTS.eliminate.subtitle, "0"]
    ]
  );
});

test("shows the current tab's title, falling back to \"Current tab\" when Chrome withholds it", async () => {
  fake.addTab({ active: true, title: "Quarterly report" });
  let document = await openPopup();
  assert.equal(document.getElementById("current-tab-title").textContent, "Quarterly report");

  fake.addTab({ active: true, title: undefined });
  document = await openPopup();
  assert.equal(document.getElementById("current-tab-title").textContent, "Current tab");
});

function pressedQuadrants(document) {
  return [...document.querySelectorAll('button.quadrant[aria-pressed="true"]')].map((button) => button.dataset.key);
}

test("highlights the quadrant the current tab is in", async () => {
  const current = fake.addTab({ active: true });
  fake.addGroup({ tabIds: [current.id], title: "📅 Schedule", color: "blue" });

  const document = await openPopup();

  assert.deepEqual(pressedQuadrants(document), ["schedule"]);
  assert.equal(quadrantButton(document, "do").getAttribute("aria-pressed"), "false");
});

test("clicking a quadrant moves the current tab there and says so", async () => {
  const current = fake.addTab({ active: true });
  const document = await openPopup();
  const status = document.getElementById("status");

  quadrantButton(document, "schedule").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Moved to 📅 Schedule");
  assert.equal(fake.groupOf(current.id).title, "📅 Schedule");
  assert.deepEqual(pressedQuadrants(document), ["schedule"]);
  assert.equal(quadrantButton(document, "schedule").querySelector(".count").textContent, "1");
});

test("clicking the highlighted quadrant takes the tab out and says so", async () => {
  const current = fake.addTab({ active: true });
  fake.addGroup({ tabIds: [current.id], title: "🔥 Do Now", color: "red" });
  const document = await openPopup();
  const status = document.getElementById("status");

  quadrantButton(document, "do").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Removed from 🔥 Do Now");
  assert.equal(fake.groupOf(current.id), null);
  assert.deepEqual(pressedQuadrants(document), []);
});

test("the remove button is enabled only while the tab is in a quadrant", async () => {
  const current = fake.addTab({ active: true });
  let document = await openPopup();
  assert.equal(document.getElementById("remove").disabled, true);

  fake.addGroup({ tabIds: [current.id], title: "👥 Delegate", color: "yellow" });
  document = await openPopup();
  assert.equal(document.getElementById("remove").disabled, false);
});

test("on a page that can't be filed, the quadrants are disabled and the popup says why", async () => {
  fake.addTab({ title: "Tab Matrix", url: "chrome://newtab/", active: true });

  const document = await openPopup();

  for (const button of document.querySelectorAll("button.quadrant")) assert.equal(button.disabled, true, button.dataset.key);
  const status = document.getElementById("status");
  assert.equal(status.textContent, "This page can't be filed");
  assert.ok(!status.classList.contains("error"));
});

test("number keys do nothing on a page that can't be filed", async () => {
  fake.addTab({ title: "Tab Matrix", url: "chrome://newtab/", active: true });
  const document = await openPopup();
  const status = document.getElementById("status");

  press(document, "1", "Digit1");
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));

  assert.equal(status.textContent, "This page can't be filed");
  assert.ok(!status.classList.contains("error"));
});

test("a page that can't be filed can still be taken out of its quadrant", async () => {
  const newTab = fake.addTab({ title: "Tab Matrix", url: "chrome://newtab/", active: true });
  fake.addGroup({ tabIds: [newTab.id], title: "🔥 Do Now", color: "red" });
  const document = await openPopup();
  const status = document.getElementById("status");
  assert.equal(quadrantButton(document, "do").getAttribute("aria-pressed"), "true");

  press(document, "0", "Digit0");
  await until(() => status.textContent.startsWith("Removed"), "a status message");

  assert.equal(status.textContent, "Removed from 🔥 Do Now");
  assert.equal(fake.groupOf(newTab.id), null);
});

test("the remove button takes the tab out of its quadrant and says so", async () => {
  const current = fake.addTab({ active: true });
  fake.addGroup({ tabIds: [current.id], title: "🗑️ Eliminate", color: "grey" });
  const document = await openPopup();
  const status = document.getElementById("status");

  document.getElementById("remove").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Removed from 🗑️ Eliminate");
  assert.equal(fake.groupOf(current.id), null);
  assert.equal(document.getElementById("remove").disabled, true);
});

test("the remove button reports when the tab already left its quadrant", async () => {
  const current = fake.addTab({ active: true });
  fake.addGroup({ tabIds: [current.id], title: "🔥 Do Now", color: "red" });
  const document = await openPopup();
  const status = document.getElementById("status");
  await fake.chrome.tabs.ungroup(current.id);

  document.getElementById("remove").click();
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Not in a quadrant");
});

test("a failed change is shown as an error, and the next success clears it", async () => {
  fake.addTab({ active: true });
  const document = await openPopup();
  const status = document.getElementById("status");
  fake.failNext("tabs.group", new Error("Tabs cannot be edited right now (user may be dragging a tab)."));

  quadrantButton(document, "do").click();
  await until(() => status.textContent !== "", "an error message");
  assert.equal(status.textContent, "Tabs cannot be edited right now (user may be dragging a tab).");
  assert.ok(status.classList.contains("error"));

  quadrantButton(document, "do").click();
  await until(() => status.textContent.startsWith("Moved"), "a success message");
  assert.ok(!status.classList.contains("error"));
});

test("the popup shows saved labels on its buttons and in its messages", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  fake.addTab({ active: true });
  const document = await openPopup();
  const status = document.getElementById("status");

  assert.equal(quadrantButton(document, "do").querySelector(".label").textContent, "Today");

  quadrantButton(document, "do").click();
  await until(() => status.textContent !== "", "a status message");
  assert.equal(status.textContent, "Moved to Today");
});

test("buttons show their bound shortcuts, and unbound ones show none", async () => {
  fake.setShortcut("quadrant-schedule", "");
  fake.setShortcut("quadrant-remove", "Alt+Shift+0");
  fake.addTab({ active: true });

  const document = await openPopup();

  const shortcutOf = (element) => element.querySelector(".shortcut").textContent;
  assert.equal(shortcutOf(quadrantButton(document, "do")), "Alt+Shift+1");
  assert.equal(shortcutOf(quadrantButton(document, "schedule")), "");
  assert.equal(shortcutOf(document.getElementById("remove")), "Alt+Shift+0");
});

test("the Settings link opens the options page", async () => {
  fake.addTab({ active: true });
  const document = await openPopup();

  document.getElementById("settings").click();
  await until(() => fake.optionsPageOpens() > 0, "the options page");

  assert.equal(fake.optionsPageOpens(), 1);
});

test("the Dashboard link opens the dashboard", async () => {
  fake.addTab({ active: true });
  const document = await openPopup();

  document.getElementById("dashboard").click();
  await until(() => fake.openedUrls().length > 0, "a new tab");

  assert.deepEqual(fake.openedUrls(), ["chrome-extension://fake/dashboard/dashboard.html"]);
});

test("the Dashboard link switches to a dashboard that's already open", async () => {
  fake.addTab({ windowId: 1, active: true });
  fake.addTab({ windowId: 2, active: true });
  const dashboard = fake.addTab({ windowId: 2, url: "chrome-extension://fake/dashboard/dashboard.html" });
  const document = await openPopup();

  document.getElementById("dashboard").click();
  await until(() => fake.focusedWindow() === 2, "the dashboard's window to focus");

  assert.ok(fake.tab(dashboard.id).active);
  assert.deepEqual(fake.openedUrls(), []);
});

function press(document, key, code, options = {}) {
  const event = new document.defaultView.KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true, ...options });
  document.body.dispatchEvent(event);
  return event;
}

test("each quadrant carries its number key on a tab", async () => {
  fake.addTab({ active: true });
  const document = await openPopup();

  const keys = [...document.querySelectorAll("button.quadrant")].map((button) => button.querySelector(".key-tab").textContent);
  assert.deepEqual(keys, ["1", "2", "3", "4"]);
});

test("a number key files the current tab, like its quadrant's button", async () => {
  const current = fake.addTab({ active: true });
  const document = await openPopup();
  const status = document.getElementById("status");

  press(document, "3", "Digit3");
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Moved to 👥 Delegate");
  assert.equal(fake.groupOf(current.id).title, "👥 Delegate");
});

test("0 takes the current tab out of its quadrant", async () => {
  const current = fake.addTab({ active: true });
  fake.addGroup({ tabIds: [current.id], title: "🔥 Do Now", color: "red" });
  const document = await openPopup();
  const status = document.getElementById("status");

  press(document, "0", "Digit0");
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Removed from 🔥 Do Now");
  assert.equal(fake.groupOf(current.id), null);
});

test("number keys held with Ctrl, Alt or ⌘ are left to the browser", async () => {
  const current = fake.addTab({ active: true });
  const document = await openPopup();

  for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
    const event = press(document, "1", "Digit1", { [modifier]: true });
    assert.equal(event.defaultPrevented, false, modifier);
  }
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fake.groupOf(current.id), null);
});

test("the Dashboard link shows its shortcut, and none once it's unbound", async () => {
  fake.addTab({ active: true });
  let document = await openPopup();
  const shortcutOf = () => document.querySelector("#dashboard .shortcut")?.textContent;
  assert.equal(shortcutOf(), "Alt+Shift+0");

  fake.setShortcut("open-dashboard", "");
  document = await openPopup();
  assert.equal(shortcutOf(), "");
});
