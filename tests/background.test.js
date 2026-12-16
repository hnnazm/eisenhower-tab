import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installFakeChrome } from "./fake-chrome.js";
import { QUADRANTS } from "../extension/config.js";
import { toggleTabQuadrant } from "../extension/quadrants.js";

const manifest = JSON.parse(readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8"));

let fake;
let instance = 0;

// background.js registers its listeners on import, so each test imports a
// fresh copy against a fresh fake.
async function loadBackground() {
  instance += 1;
  await import(`../extension/background.js?instance=${instance}`);
}

beforeEach(async () => {
  fake = installFakeChrome();
  await loadBackground();
});

// Background work a test started must finish before the next test installs a
// new fake, or it would run against that one.
afterEach(() => fake.settle());

test("a quadrant shortcut toggles the tab Chrome passes in", async () => {
  fake.addTab({ active: true });
  const passed = fake.addTab({ active: false });

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", passed);

  assert.equal(fake.groupOf(passed.id).title, "🔥 Do Now");
});

// Eliminate has no default key: Chrome allows four suggestions, and the
// fourth opens the dashboard.
test("every quadrant shortcut in the manifest toggles its own quadrant", async () => {
  const shortcuts = [
    ["quadrant-do", "Alt+Shift+1", "do"],
    ["quadrant-schedule", "Alt+Shift+2", "schedule"],
    ["quadrant-delegate", "Alt+Shift+3", "delegate"],
    ["quadrant-eliminate", undefined, "eliminate"]
  ];

  for (const [command, key, quadrantKey] of shortcuts) {
    assert.equal(manifest.commands?.[command]?.suggested_key?.default, key, `${command} shortcut`);

    const tab = fake.addTab();
    await fake.chrome.commands.onCommand.dispatch(command, tab);

    assert.equal(fake.groupOf(tab.id).title, QUADRANTS[quadrantKey].title, command);
  }
});

test("a shortcut without a tab toggles the last-focused window's active tab", async () => {
  const otherWindowTab = fake.addTab({ windowId: 1, active: true });
  const focusedWindowTab = fake.addTab({ windowId: 2, active: true });
  fake.focusWindow(2);

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", undefined);

  assert.equal(fake.groupOf(focusedWindowTab.id).title, "🔥 Do Now");
  assert.equal(fake.groupOf(otherWindowTab.id), null);
});

test("commands that aren't quadrant shortcuts are ignored", async () => {
  const tab = fake.addTab({ active: true });

  await fake.chrome.commands.onCommand.dispatch("some-other-command", tab);

  assert.equal(fake.groupOf(tab.id), null);
});

test("the remove shortcut takes the tab out of its quadrant", async () => {
  const tab = fake.addTab({ active: true });
  await fake.chrome.commands.onCommand.dispatch("quadrant-do", tab);

  await fake.chrome.commands.onCommand.dispatch("quadrant-remove", tab);

  assert.equal(fake.groupOf(tab.id), null);
});

test("installing adds a menu item for each quadrant, then a separator and Remove", async () => {
  await fake.chrome.runtime.onInstalled.dispatch({ reason: "install" });

  const items = fake.menuItems();
  const root = items.find((item) => item.id === "quadrant-root");
  assert.deepEqual(root.contexts, ["page", "action"]);
  const children = items
    .filter((item) => item.parentId === "quadrant-root")
    .map((item) => (item.type === "separator" ? "---" : `${item.id}: ${item.title}`));
  assert.deepEqual(children, [
    "quadrant-do: 🔥 Do Now — Urgent & Important",
    "quadrant-schedule: 📅 Schedule — Important, Not Urgent",
    "quadrant-delegate: 👥 Delegate — Urgent, Not Important",
    "quadrant-eliminate: 🗑️ Eliminate — Not Urgent, Not Important",
    "---",
    "quadrant-remove: Remove from quadrant"
  ]);
});

test("reinstalling doesn't create duplicate menu items", async () => {
  await fake.chrome.runtime.onInstalled.dispatch({ reason: "install" });
  const itemCount = fake.menuItems().length;

  await fake.chrome.runtime.onInstalled.dispatch({ reason: "update" });

  assert.deepEqual(fake.menuErrors(), []);
  assert.equal(fake.menuItems().length, itemCount);
});

test("choosing a menu item runs its action on the clicked tab", async () => {
  fake.addTab({ active: true });
  const clicked = fake.addTab({ active: false });

  await fake.chrome.contextMenus.onClicked.dispatch({ menuItemId: "quadrant-schedule" }, clicked);
  assert.equal(fake.groupOf(clicked.id).title, "📅 Schedule");

  await fake.chrome.contextMenus.onClicked.dispatch({ menuItemId: "quadrant-remove" }, clicked);
  assert.equal(fake.groupOf(clicked.id), null);
});

test("shortcuts and menu items leave a page that can't be filed alone", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const newTab = fake.addTab({ url: "chrome://newtab/" });
  const page = fake.addTab();

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", newTab);
  await fake.chrome.contextMenus.onClicked.dispatch({ menuItemId: "quadrant-schedule" }, newTab);

  assert.equal(fake.groupOf(newTab.id), null);
  assert.equal(warn.mock.callCount(), 2);
  for (const call of warn.mock.calls) assert.match(String(call.arguments.at(-1)), /This page can't be filed/);

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", page);
  assert.equal(fake.groupOf(page.id).title, "🔥 Do Now");
});

test("quick shortcuts on two tabs create only one quadrant group", async () => {
  const first = fake.addTab();
  const second = fake.addTab();

  await Promise.all([
    fake.chrome.commands.onCommand.dispatch("quadrant-do", first),
    fake.chrome.commands.onCommand.dispatch("quadrant-do", second)
  ]);

  assert.equal(fake.groups(1).length, 1);
  assert.equal(fake.groupOf(first.id).id, fake.groupOf(second.id).id);
});

test("a failed tab-group change is logged and later shortcuts still work", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const tab = fake.addTab();
  fake.failNext("tabs.group", new Error("Tabs cannot be edited right now (user may be dragging a tab)."));

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", tab);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments.at(-1)), /Tabs cannot be edited right now/);

  await fake.chrome.commands.onCommand.dispatch("quadrant-do", tab);
  assert.equal(fake.groupOf(tab.id).title, "🔥 Do Now");
});

test("renaming a label renames its groups in every window", async () => {
  const inFirstWindow = fake.addTab({ windowId: 1 });
  const inSecondWindow = fake.addTab({ windowId: 2 });
  await fake.chrome.commands.onCommand.dispatch("quadrant-do", inFirstWindow);
  await fake.chrome.commands.onCommand.dispatch("quadrant-do", inSecondWindow);

  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  await fake.settle();

  assert.equal(fake.groupOf(inFirstWindow.id).title, "Today");
  assert.equal(fake.groupOf(inSecondWindow.id).title, "Today");
});

// The dashboard and the popup file on their own while the background renames,
// one window's group after another.
test("a filing during a label rename joins the renamed group", async () => {
  const filed = [1, 3, 2].map((windowId) => fake.addTab({ windowId }));
  const filing = fake.addTab({ windowId: 2 });
  for (const tab of filed) await fake.chrome.commands.onCommand.dispatch("quadrant-do", tab);
  await fake.settle();

  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  await Promise.all([fake.settle(), toggleTabQuadrant(filing.id, "do")]);

  assert.deepEqual(fake.groups(2).map((group) => group.title), ["Today"]);
  assert.equal(fake.groupOf(filing.id).id, fake.groupOf(filed[2].id).id);
});

test("swapping two labels keeps each tab in its quadrant", async () => {
  const doTab = fake.addTab();
  const scheduleTab = fake.addTab();
  await fake.chrome.commands.onCommand.dispatch("quadrant-do", doTab);
  await fake.chrome.commands.onCommand.dispatch("quadrant-schedule", scheduleTab);

  await fake.chrome.storage.sync.set({ labels: { do: "📅 Schedule", schedule: "🔥 Do Now" } });
  await fake.settle();

  assert.equal(fake.groupOf(doTab.id).title, "📅 Schedule");
  assert.equal(fake.groupOf(scheduleTab.id).title, "🔥 Do Now");
});

test("other storage changes are ignored", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const tab = fake.addTab();
  await fake.chrome.commands.onCommand.dispatch("quadrant-do", tab);

  await fake.chrome.storage.sync.set({ somethingElse: true });
  await fake.settle();

  assert.equal(warn.mock.callCount(), 0);
  assert.equal(fake.groupOf(tab.id).title, "🔥 Do Now");
});

function menuTitle(id) {
  return fake.menuItems().find((item) => item.id === id)?.title;
}

test("the menu uses saved labels, on install and after a change", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  await fake.settle();
  await fake.chrome.runtime.onInstalled.dispatch({ reason: "install" });
  assert.equal(menuTitle("quadrant-do"), "Today — Urgent & Important");

  await fake.chrome.storage.sync.set({ labels: { do: "Right now" } });
  await fake.settle();
  assert.equal(menuTitle("quadrant-do"), "Right now — Urgent & Important");
  assert.deepEqual(fake.menuErrors(), []);
});

test("the dashboard shortcut opens the dashboard", async () => {
  fake.addTab({ active: true });

  await fake.chrome.commands.onCommand.dispatch("open-dashboard");
  await until(() => fake.openedUrls().length > 0, "a new tab");

  assert.deepEqual(fake.openedUrls(), ["chrome-extension://fake/dashboard/dashboard.html"]);
});

test("the dashboard shortcut switches to a dashboard that's already open", async () => {
  fake.addTab({ windowId: 1, active: true });
  fake.addTab({ windowId: 2, active: true });
  const dashboard = fake.addTab({ windowId: 2, url: "chrome-extension://fake/dashboard/dashboard.html" });

  await fake.chrome.commands.onCommand.dispatch("open-dashboard");
  await until(() => fake.focusedWindow() === 2, "the dashboard's window to focus");

  assert.ok(fake.tab(dashboard.id).active);
  assert.deepEqual(fake.openedUrls(), []);
});

// The fake's API calls settle on setImmediate, so polling on it is deterministic.
async function until(predicate, description) {
  for (let i = 0; i < 500; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`timed out waiting for ${description}`);
}
