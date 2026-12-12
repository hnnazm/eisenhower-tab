import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { installFakeChrome } from "./fake-chrome.js";

const dashboardUrl = new URL("../extension/dashboard/dashboard.html", import.meta.url);

let fake;
let dashboardTab;
let instance = 0;

beforeEach(() => {
  fake = installFakeChrome();
  dashboardTab = undefined;
});

// The fake's API calls settle on setImmediate, so polling on it is deterministic.
async function until(predicate, description) {
  for (let i = 0; i < 500; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`timed out waiting for ${description}`);
}

// Lets any async work a click started run to completion, for asserting that
// nothing happened.
async function settle() {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
}

function section(document, key) {
  return document.querySelector(`section[data-key="${key}"]`);
}

// Opens (or reloads) the dashboard in its own tab, as Chrome would, and waits
// for the first render.
async function openDashboard() {
  dashboardTab ??= fake.addTab({ title: "Dashboard", url: "chrome-extension://fake/dashboard/dashboard.html" });
  fake.setCurrentTab(dashboardTab.id);
  const { document } = new JSDOM(readFileSync(dashboardUrl, "utf8")).window;
  globalThis.document = document;
  instance += 1;
  await import(`${new URL("dashboard.js", dashboardUrl).href}?instance=${instance}`);
  await until(() => section(document, "inbox")?.querySelector(".count").textContent !== "", "first render");
  return document;
}

function rows(document, key) {
  return [...section(document, key).querySelectorAll("li.tab")].map((row) => ({
    title: row.querySelector(".title").textContent,
    host: row.querySelector(".host").textContent
  }));
}

test("shows each quadrant's tabs under its saved label", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  const report = fake.addTab({ title: "Quarterly report", url: "https://docs.example.com/q3" });
  fake.addGroup({ tabIds: [report.id], title: "Today", color: "red" });
  fake.addTab({ title: "News", url: "https://news.example.org/" });

  const document = await openDashboard();

  const doSection = section(document, "do");
  assert.equal(doSection.querySelector(".label").textContent, "Today");
  assert.equal(doSection.querySelector(".sub").textContent, "Urgent & Important");
  assert.equal(doSection.querySelector(".count").textContent, "1");
  assert.deepEqual(rows(document, "do"), [{ title: "Quarterly report", host: "docs.example.com" }]);
  assert.deepEqual(rows(document, "schedule"), []);
  assert.equal(section(document, "inbox").querySelector(".label").textContent, "Inbox");
  assert.deepEqual(rows(document, "inbox"), [{ title: "News", host: "news.example.org" }]);
});

test("titles render as text, never as HTML", async () => {
  const hostileTitle = '<img src=x onerror="alert(1)">Free prize';
  fake.addTab({ title: hostileTitle });

  const document = await openDashboard();

  assert.equal(rows(document, "inbox")[0].title, hostileTitle);
  assert.equal(document.querySelector("#board img"), null);
});

function windowBadges(document, key) {
  return [...section(document, key).querySelectorAll("li.tab")].map((row) => row.querySelector(".window")?.textContent ?? null);
}

test("the window badge appears only when more than one window is open", async () => {
  fake.addTab({ windowId: 1 });
  let document = await openDashboard();
  assert.deepEqual(windowBadges(document, "inbox"), [null]);

  fake.addTab({ windowId: 7 });
  document = await openDashboard();
  assert.deepEqual(windowBadges(document, "inbox"), ["Window 1", "Window 2"]);
});

function row(document, tabId) {
  return document.querySelector(`li.tab[data-tab-id="${tabId}"]`);
}

test("clicking a tab's title switches to it", async () => {
  fake.addTab({ windowId: 2, active: true });
  const target = fake.addTab({ windowId: 2, title: "Spec" });
  const document = await openDashboard();

  row(document, target.id).querySelector(".title").click();
  await until(() => fake.focusedWindow() === 2, "the tab's window to focus");

  assert.ok(fake.tab(target.id).active);
});

function chip(document, tabId, quadrantKey) {
  return row(document, tabId).querySelector(`button.chip[data-quadrant="${quadrantKey}"]`);
}

async function clickAndWaitForStatus(document, button) {
  const status = document.getElementById("status");
  status.textContent = "";
  button.click();
  await until(() => status.textContent !== "", "a status message");
  return status;
}

test("a quadrant chip moves the tab there and says so", async () => {
  const tab = fake.addTab({ title: "Plan" });
  const document = await openDashboard();

  const status = await clickAndWaitForStatus(document, chip(document, tab.id, "schedule"));

  assert.equal(status.textContent, "Moved to 📅 Schedule");
  assert.equal(fake.groupOf(tab.id).title, "📅 Schedule");
  assert.deepEqual(rows(document, "schedule").map((r) => r.title), ["Plan"]);
  assert.deepEqual(rows(document, "inbox"), []);
});

test("the current quadrant's chip is pressed, and clicking it removes the tab", async () => {
  const tab = fake.addTab({ title: "Invoice" });
  fake.addGroup({ tabIds: [tab.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  const pressed = () =>
    [...row(document, tab.id).querySelectorAll('button.chip[aria-pressed="true"]')].map((c) => c.dataset.quadrant);
  assert.deepEqual(pressed(), ["do"]);
  assert.equal(chip(document, tab.id, "do").title, "Remove from 🔥 Do Now");

  const status = await clickAndWaitForStatus(document, chip(document, tab.id, "do"));

  assert.equal(status.textContent, "Removed from 🔥 Do Now");
  assert.equal(fake.groupOf(tab.id), null);
  assert.deepEqual(pressed(), []);
});

test("a failed change is shown as an error", async () => {
  const tab = fake.addTab();
  const document = await openDashboard();
  fake.failNext("tabs.group", new Error("Tabs cannot be edited right now (user may be dragging a tab)."));

  const status = await clickAndWaitForStatus(document, chip(document, tab.id, "do"));

  assert.equal(status.textContent, "Tabs cannot be edited right now (user may be dragging a tab).");
  assert.ok(status.classList.contains("error"));
});

test("the close button closes the tab", async () => {
  const keep = fake.addTab({ title: "Keep" });
  const close = fake.addTab({ title: "Old thread" });
  const document = await openDashboard();

  const status = await clickAndWaitForStatus(document, row(document, close.id).querySelector("button.close"));

  assert.equal(status.textContent, "Closed “Old thread”");
  assert.equal(fake.hasTab(close.id), false);
  assert.ok(fake.hasTab(keep.id));
  assert.deepEqual(rows(document, "inbox").map((r) => r.title), ["Keep"]);
});

async function eliminateTwoTabsKeepingOne() {
  const doomed = [fake.addTab({ title: "Ad" }), fake.addTab({ title: "Spam" })];
  fake.addGroup({ tabIds: doomed.map((tab) => tab.id), title: "🗑️ Eliminate", color: "grey" });
  const kept = fake.addTab({ title: "Work" });
  fake.addGroup({ tabIds: [kept.id], title: "🔥 Do Now", color: "red" });
  return { doomed, kept };
}

test("closing all Eliminate tabs asks first, then closes only them", async () => {
  const { doomed, kept } = await eliminateTwoTabsKeepingOne();
  const document = await openDashboard();
  const confirmation = document.getElementById("confirm-close");

  document.getElementById("close-eliminate").click();
  assert.equal(confirmation.hidden, false);
  assert.match(confirmation.textContent, /Close 2 tabs\?/);
  assert.ok(doomed.every((tab) => fake.hasTab(tab.id)));

  const status = await clickAndWaitForStatus(document, document.getElementById("confirm-close-yes"));

  assert.equal(status.textContent, "Closed 2 tabs");
  assert.ok(doomed.every((tab) => !fake.hasTab(tab.id)));
  assert.ok(fake.hasTab(kept.id));
  assert.equal(confirmation.hidden, true);
});

test("Cancel leaves the Eliminate tabs open", async () => {
  const { doomed } = await eliminateTwoTabsKeepingOne();
  const document = await openDashboard();
  const confirmation = document.getElementById("confirm-close");

  document.getElementById("close-eliminate").click();
  document.getElementById("confirm-close-no").click();
  await settle();

  assert.equal(confirmation.hidden, true);
  assert.equal(document.getElementById("close-eliminate").hidden, false);
  assert.ok(doomed.every((tab) => fake.hasTab(tab.id)));
});

test("Close all is disabled while Eliminate is empty", async () => {
  fake.addTab();
  let document = await openDashboard();
  assert.equal(document.getElementById("close-eliminate").disabled, true);

  await eliminateTwoTabsKeepingOne();
  document = await openDashboard();
  assert.equal(document.getElementById("close-eliminate").disabled, false);
});

test("Close all still works when a listed tab was closed elsewhere", async () => {
  const { doomed } = await eliminateTwoTabsKeepingOne();
  const document = await openDashboard();
  document.getElementById("close-eliminate").click();
  await fake.chrome.tabs.remove(doomed[0].id);

  const status = await clickAndWaitForStatus(document, document.getElementById("confirm-close-yes"));

  assert.equal(status.textContent, "Closed 1 tab");
  assert.equal(fake.hasTab(doomed[1].id), false);
});

function shownTitles(document, key) {
  return rows(document, key).map((r) => r.title);
}

test("a tab opened elsewhere appears without reloading", async () => {
  const document = await openDashboard();

  fake.addTab({ title: "New article" });

  await until(() => shownTitles(document, "inbox").includes("New article"), "the new tab to show");
});

test("a tab closed elsewhere disappears", async () => {
  const tab = fake.addTab({ title: "Old tab" });
  const document = await openDashboard();

  await fake.chrome.tabs.remove(tab.id);

  await until(() => !shownTitles(document, "inbox").includes("Old tab"), "the closed tab to go");
});

test("a tab regrouped elsewhere moves to its new column", async () => {
  const tab = fake.addTab({ title: "Draft" });
  fake.addGroup({ tabIds: [tab.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();

  await fake.chrome.tabs.ungroup(tab.id);

  await until(() => shownTitles(document, "inbox").includes("Draft"), "the tab to move to the inbox");
  assert.deepEqual(shownTitles(document, "do"), []);
});

test("a group renamed to a quadrant label moves its tabs there", async () => {
  const tab = fake.addTab({ title: "Reading" });
  const group = fake.addGroup({ tabIds: [tab.id], title: "Research" });
  const document = await openDashboard();

  await fake.chrome.tabGroups.update(group.id, { title: "📅 Schedule" });

  await until(() => shownTitles(document, "schedule").includes("Reading"), "the tab to move to Schedule");
  assert.deepEqual(shownTitles(document, "inbox"), []);
});

test("renaming a label updates the column heading", async () => {
  const document = await openDashboard();

  await fake.chrome.storage.sync.set({ labels: { schedule: "Later" } });

  const heading = () => section(document, "schedule").querySelector(".label").textContent;
  await until(() => heading() === "Later", "the new label");
});

test("a tab dragged to another window updates its window badge", async () => {
  fake.addTab({ windowId: 1 });
  const dragged = fake.addTab({ windowId: 2 });
  const document = await openDashboard();
  assert.deepEqual(windowBadges(document, "inbox"), ["Window 1", "Window 2"]);

  fake.moveTabToWindow(dragged.id, 1);

  await until(() => windowBadges(document, "inbox").every((badge) => badge === null), "the badges to go");
});

test("a burst of tab changes is drawn in one pass", async () => {
  const document = await openDashboard();
  const queriesBefore = fake.calls("tabs.query");

  for (let i = 1; i <= 5; i++) fake.addTab({ title: `Restored ${i}` });
  await until(() => shownTitles(document, "inbox").length === 5, "the restored tabs to show");
  await settle();

  assert.equal(fake.calls("tabs.query") - queriesBefore, 1);
});

test("a failed refresh shows an error and later refreshes still work", async () => {
  const document = await openDashboard();
  const status = document.getElementById("status");

  fake.failNext("tabs.query", new Error("Tabs cannot be queried right now."));
  fake.addTab({ title: "First" });
  await until(() => status.textContent !== "", "an error message");
  assert.equal(status.textContent, "Tabs cannot be queried right now.");
  assert.ok(status.classList.contains("error"));

  fake.addTab({ title: "Second" });
  await until(() => shownTitles(document, "inbox").length === 2, "both tabs to show");
});
