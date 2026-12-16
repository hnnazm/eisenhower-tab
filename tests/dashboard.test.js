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
  const { window } = new JSDOM(readFileSync(dashboardUrl, "utf8"));
  const { document } = window;
  // jsdom lays nothing out, so every box is placed in view, one row tall.
  window.Element.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 44 });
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
  assert.equal(document.querySelector("#board img:not(.favicon)"), null);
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

  const dashboard = dashboardTab;

  row(document, target.id).querySelector(".title").click();
  await until(() => !fake.hasTab(dashboard.id), "the dashboard to close");

  assert.equal(fake.focusedWindow(), 2);
  assert.ok(fake.tab(target.id).active);
});

test("clicking anywhere on a row opens its tab", async () => {
  fake.addTab({ windowId: 2, active: true });
  const target = fake.addTab({ windowId: 2, title: "Spec" });
  const document = await openDashboard();

  const dashboard = dashboardTab;

  row(document, target.id).click();
  await until(() => !fake.hasTab(dashboard.id), "the dashboard to close");

  assert.equal(fake.focusedWindow(), 2);
  assert.ok(fake.tab(target.id).active);
});

test("clicking a row's chip or close button doesn't also open the tab", async () => {
  fake.addTab({ windowId: 2, active: true });
  const target = fake.addTab({ windowId: 2, title: "Spec" });
  const document = await openDashboard();

  chip(document, target.id, "do").click();
  await until(() => document.getElementById("status").textContent !== "", "a status message");

  assert.equal(fake.tab(target.id).active, false);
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

test("Close all leaves dashboards open even when they sit in Eliminate", async () => {
  const junk = fake.addTab({ title: "Junk" });
  dashboardTab = fake.addTab({ title: "Tab Matrix", url: "chrome-extension://fake/dashboard/dashboard.html" });
  const otherDashboard = fake.addTab({ title: "Tab Matrix", url: "chrome://newtab/" });
  fake.addGroup({ tabIds: [junk.id, dashboardTab.id, otherDashboard.id], title: "🗑️ Eliminate", color: "grey" });
  const document = await openDashboard();
  document.getElementById("close-eliminate").click();

  const status = await clickAndWaitForStatus(document, document.getElementById("confirm-close-yes"));

  assert.equal(status.textContent, "Closed 1 tab");
  assert.equal(fake.hasTab(junk.id), false);
  assert.ok(fake.hasTab(dashboardTab.id) && fake.hasTab(otherDashboard.id));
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

function focusedTitles(document) {
  return [...document.querySelectorAll("li.tab.focus .title")].map((title) => title.textContent);
}

test("the first Do Now tab is marked as the focus", async () => {
  const plan = fake.addTab({ title: "Plan" });
  const first = fake.addTab({ title: "Board deck" });
  const second = fake.addTab({ title: "Invoice" });
  fake.addGroup({ tabIds: [plan.id], title: "📅 Schedule", color: "blue" });
  fake.addGroup({ tabIds: [first.id, second.id], title: "🔥 Do Now", color: "red" });

  const document = await openDashboard();

  assert.deepEqual(focusedTitles(document), ["Board deck"]);
  const labels = [...document.querySelectorAll(".focus-mark")].map((mark) => mark.closest("li.tab").querySelector(".title").textContent);
  assert.deepEqual(labels, ["Board deck"], "the focus is labelled in words, not only by colour");
});

test("the first Schedule tab is the focus when Do Now is empty", async () => {
  const later = fake.addTab({ title: "Upgrade plan" });
  const handOff = fake.addTab({ title: "Expenses" });
  fake.addGroup({ tabIds: [handOff.id], title: "👥 Delegate", color: "yellow" });
  fake.addGroup({ tabIds: [later.id], title: "📅 Schedule", color: "blue" });

  const document = await openDashboard();

  assert.deepEqual(focusedTitles(document), ["Upgrade plan"]);
});

test("with Do Now and Schedule empty, the page asks you to sort the Inbox", async () => {
  fake.addTab({ title: "Article" });
  fake.addTab({ title: "Weather" });
  const spam = fake.addTab({ title: "Deals" });
  fake.addGroup({ tabIds: [spam.id], title: "🗑️ Eliminate", color: "grey" });

  const document = await openDashboard();

  assert.deepEqual(focusedTitles(document), []);
  const message = document.getElementById("no-focus");
  assert.equal(message.textContent, "Nothing to focus on yet. Sort the 2 tabs in your Inbox: press I to open it.");
  assert.equal(message.querySelector("kbd")?.textContent, "I");
  assert.equal(emptyHint(document, "do"), null, "one message in Do Now, not two");

  press(document, "i");
  assert.equal(message.textContent, "Nothing to focus on yet. Sort the 2 tabs in your Inbox.");
});

test("with nothing to focus on or sort, the page says so", async () => {
  const spam = fake.addTab({ title: "Deals" });
  fake.addGroup({ tabIds: [spam.id], title: "🗑️ Eliminate", color: "grey" });

  const document = await openDashboard();

  assert.equal(document.getElementById("no-focus").textContent, "Nothing to focus on, and nothing left to sort.");
});

function cursorTitle(document) {
  return document.activeElement?.closest("li.tab")?.querySelector(".title").textContent ?? null;
}

test("the keyboard cursor starts on the focus tab", async () => {
  fake.addTab({ title: "Article" });
  const deck = fake.addTab({ title: "Board deck" });
  fake.addGroup({ tabIds: [deck.id], title: "🔥 Do Now", color: "red" });

  const document = await openDashboard();

  assert.equal(cursorTitle(document), "Board deck");
});

function press(document, key, options = {}) {
  const target = document.activeElement ?? document.body;
  const event = new document.defaultView.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options });
  target.dispatchEvent(event);
  return event;
}

// One tab in each of the first three quadrants, in matrix order.
function fileOneTabEach() {
  const tabs = ["Deck", "Plan", "Expenses"].map((title) => fake.addTab({ title }));
  fake.addGroup({ tabIds: [tabs[0].id], title: "🔥 Do Now", color: "red" });
  fake.addGroup({ tabIds: [tabs[1].id], title: "📅 Schedule", color: "blue" });
  fake.addGroup({ tabIds: [tabs[2].id], title: "👥 Delegate", color: "yellow" });
  return tabs;
}

test("J and K move the cursor through the tabs, across quadrants", async () => {
  fileOneTabEach();
  const document = await openDashboard();

  press(document, "j");
  assert.equal(cursorTitle(document), "Plan");
  press(document, "j");
  assert.equal(cursorTitle(document), "Expenses");
  press(document, "j");
  assert.equal(cursorTitle(document), "Expenses");
  press(document, "k");
  assert.equal(cursorTitle(document), "Plan");
});

// Two tabs in Do Now and in Schedule, one in Delegate.
function fileTabsInThreeQuadrants() {
  const groups = [
    ["🔥 Do Now", "red", ["Deck", "Notes"]],
    ["📅 Schedule", "blue", ["Plan", "Roadmap"]],
    ["👥 Delegate", "yellow", ["Expenses"]]
  ];
  for (const [title, color, tabTitles] of groups) {
    const tabs = tabTitles.map((tabTitle) => fake.addTab({ title: tabTitle }));
    fake.addGroup({ tabIds: tabs.map((tab) => tab.id), title, color });
  }
}

test("⇧J and ⇧K move the cursor to the first tab of the next or previous quadrant", async () => {
  fileTabsInThreeQuadrants();
  const document = await openDashboard();

  press(document, "J", { shiftKey: true });
  assert.equal(cursorTitle(document), "Plan");
  press(document, "J", { shiftKey: true });
  assert.equal(cursorTitle(document), "Expenses");
  press(document, "K", { shiftKey: true });
  assert.equal(cursorTitle(document), "Plan");
  press(document, "j");
  press(document, "K", { shiftKey: true });
  assert.equal(cursorTitle(document), "Deck");
});

test("⇧J skips empty and hidden quadrants, ends at the open Inbox, and doesn't wrap", async () => {
  const deck = fake.addTab({ title: "Deck" });
  const ad = fake.addTab({ title: "Ad" });
  fake.addTab({ title: "Article" });
  fake.addGroup({ tabIds: [deck.id], title: "🔥 Do Now", color: "red" });
  fake.addGroup({ tabIds: [ad.id], title: "🗑️ Eliminate", color: "grey" });
  const document = await openDashboard();
  const pressShifted = (key) => press(document, key, { shiftKey: true });

  pressShifted("J");
  assert.equal(cursorTitle(document), "Ad");
  pressShifted("J");
  assert.equal(cursorTitle(document), "Ad", "the hidden Inbox is skipped");

  press(document, "i");
  pressShifted("J");
  assert.equal(cursorTitle(document), "Article");
  pressShifted("J");
  assert.equal(cursorTitle(document), "Article");

  pressShifted("K");
  pressShifted("K");
  pressShifted("K");
  assert.equal(cursorTitle(document), "Deck");
});

test("with Caps Lock on, letter keys work as they do without it", async () => {
  fileTabsInThreeQuadrants();
  const document = await openDashboard();

  press(document, "J");
  assert.equal(cursorTitle(document), "Notes");
  press(document, "K");
  assert.equal(cursorTitle(document), "Deck");
  press(document, "I");
  assert.equal(section(document, "inbox").hidden, false);
});

test("Enter opens the tab under the cursor", async () => {
  fake.addTab({ windowId: 2, active: true });
  const [, plan] = fileOneTabEach();
  fake.moveTabToWindow(plan.id, 2);
  fake.addGroup({ tabIds: [plan.id], title: "📅 Schedule", color: "blue" });
  const document = await openDashboard();
  await until(() => cursorTitle(document) === "Deck", "the cursor on the focus tab");

  const dashboard = dashboardTab;
  press(document, "j");
  press(document, "Enter");

  await until(() => !fake.hasTab(dashboard.id), "the dashboard to close");
  assert.equal(fake.focusedWindow(), 2);
  assert.ok(fake.tab(plan.id).active);
});

test("Enter on any other button is left to that button", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const chip = document.querySelector("li.tab button.chip");
  chip.focus();

  const event = new document.defaultView.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  chip.dispatchEvent(event);

  assert.equal(event.defaultPrevented, false);
});

function pressDigit(document, digit, options = {}) {
  press(document, options.shiftKey ? "!@#$".charAt(digit - 1) || String(digit) : String(digit), { code: `Digit${digit}`, ...options });
}

test("a number key files the tab under the cursor", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();
  const status = document.getElementById("status");

  pressDigit(document, 2);
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Moved to 📅 Schedule");
  assert.equal(fake.groupOf(deck.id).title, "📅 Schedule");
});

test("number keys do nothing without a tab under the cursor", async () => {
  const document = await openDashboard();

  pressDigit(document, 1);
  await settle();

  assert.equal(document.getElementById("status").textContent, "");
});

test("the cursor stays on its tab after the board redraws", async () => {
  const [, , expenses] = fileOneTabEach();
  const document = await openDashboard();
  press(document, "j");
  press(document, "j");

  pressDigit(document, 4);
  await until(() => fake.groupOf(expenses.id)?.title === "🗑️ Eliminate", "the tab to move");
  await until(() => document.getElementById("status").textContent !== "", "the redraw");

  assert.equal(cursorTitle(document), "Expenses");
});

test("0 takes the tab under the cursor back to the Inbox", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();
  const status = document.getElementById("status");

  pressDigit(document, 0);
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Removed from 🔥 Do Now");
  assert.equal(fake.groupOf(deck.id), null);
});

test("0 on an Inbox tab says it's already there", async () => {
  fake.addTab({ title: "Unsorted" });
  const document = await openDashboard();
  const status = document.getElementById("status");
  press(document, "i");
  press(document, "j");

  pressDigit(document, 0);
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Already in the Inbox");
});

test("X closes the tab under the cursor", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();
  const status = document.getElementById("status");

  press(document, "x");
  await until(() => status.textContent !== "", "a status message");

  assert.equal(status.textContent, "Closed “Deck”");
  assert.equal(fake.hasTab(deck.id), false);
});

test("after closing a tab, the cursor moves to the next one", async () => {
  fileOneTabEach();
  const spam = ["Ad", "Spam"].map((title) => fake.addTab({ title }));
  fake.addGroup({ tabIds: spam.map((tab) => tab.id), title: "🗑️ Eliminate", color: "grey" });
  const document = await openDashboard();
  for (let i = 0; i < 3; i++) press(document, "j");
  assert.equal(cursorTitle(document), "Ad");

  press(document, "x");
  await until(() => !fake.hasTab(spam[0].id) && cursorTitle(document) !== "Ad", "the redraw");

  assert.equal(cursorTitle(document), "Spam");
});

test("keys with Ctrl, Alt or ⌘ are left to the browser", async () => {
  fileOneTabEach();
  const document = await openDashboard();

  for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
    const event = new document.defaultView.KeyboardEvent("keydown", { key: "j", bubbles: true, cancelable: true, [modifier]: true });
    document.activeElement.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false, modifier);
  }
  assert.equal(cursorTitle(document), "Deck");
});

function visibleQuadrants(document) {
  return ["do", "schedule", "delegate", "eliminate"].filter((key) => !section(document, key).hidden);
}

test("⇧ and a number expand that quadrant to the full page, and Esc restores the matrix", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();

  pressDigit(document, 2, { shiftKey: true });
  assert.deepEqual(visibleQuadrants(document), ["schedule"]);
  assert.equal(document.getElementById("board").dataset.expanded, "schedule");
  assert.equal(cursorTitle(document), "Plan");

  press(document, "Escape");
  assert.deepEqual(visibleQuadrants(document), ["do", "schedule", "delegate", "eliminate"]);
  await settle();
  assert.equal(fake.groupOf(deck.id).title, "🔥 Do Now");
});

test("a quadrant's expand button opens it to the full page and back", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const expand = section(document, "delegate").querySelector("button.expand");
  assert.equal(expand.getAttribute("aria-expanded"), "false");

  expand.click();
  assert.deepEqual(visibleQuadrants(document), ["delegate"]);
  assert.equal(expand.getAttribute("aria-expanded"), "true");

  expand.click();
  assert.deepEqual(visibleQuadrants(document), ["do", "schedule", "delegate", "eliminate"]);
  assert.equal(expand.getAttribute("aria-expanded"), "false");
});

test("the Inbox is hidden until you ask for it", async () => {
  fake.addTab({ title: "Article" });
  fake.addTab({ title: "Weather" });
  const document = await openDashboard();
  const inbox = section(document, "inbox");
  const toggle = document.getElementById("inbox-toggle");
  assert.equal(inbox.hidden, true);
  assert.equal(toggle.textContent, "Inbox · 2 to sort");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");

  press(document, "i");
  assert.equal(inbox.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");

  toggle.click();
  assert.equal(inbox.hidden, true);
});

test("other dashboards, new tabs and the settings page aren't listed", async () => {
  fake.addTab({ title: "News", url: "https://news.example.org/" });
  fake.addTab({ title: "Tab Matrix", url: "chrome://newtab/" });
  fake.addTab({ title: "Tab Matrix", url: "chrome-extension://fake/dashboard/dashboard.html" });
  fake.addTab({ title: "Settings", url: "chrome-extension://fake/options/options.html" });

  const document = await openDashboard();

  assert.deepEqual(rows(document, "inbox"), [{ title: "News", host: "news.example.org" }]);
  assert.equal(document.getElementById("inbox-toggle").textContent, "Inbox · 1 to sort");
});

test("with a quadrant expanded, J reaches the open Inbox", async () => {
  fileOneTabEach();
  fake.addTab({ title: "Unsorted" });
  const document = await openDashboard();
  press(document, "i");
  pressDigit(document, 1, { shiftKey: true });

  press(document, "j");

  assert.equal(cursorTitle(document), "Unsorted");
});

test("? lists every key, and Esc hides the list", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const help = document.getElementById("key-help");
  assert.equal(help.hidden, true);

  press(document, "?");
  assert.equal(help.hidden, false);
  const keys = [...help.querySelectorAll("dt")].map((dt) => dt.textContent);
  assert.deepEqual(keys, ["J K", "⇧J ⇧K", "F", "/", "↵", "1–4", "0", "X", "⇧1–4", "I", "Esc", "?"]);
  assert.match(document.querySelector(".legend").textContent, /F jump/);
  assert.match(document.querySelector(".legend").textContent, /\/ search/);

  pressDigit(document, 3, { shiftKey: true });
  press(document, "Escape");
  assert.equal(help.hidden, true);
  assert.deepEqual(visibleQuadrants(document), ["delegate"]);
  press(document, "Escape");
  assert.deepEqual(visibleQuadrants(document), ["do", "schedule", "delegate", "eliminate"]);

  document.getElementById("key-help-toggle").click();
  assert.equal(help.hidden, false);
});

// The jump label on each row that has one, as [title, label].
function shownJumpLabels(document) {
  return [...document.querySelectorAll("li.tab")]
    .filter((row) => row.querySelector(".jump-label"))
    .map((row) => [row.querySelector(".title").textContent, row.querySelector(".jump-label").textContent]);
}

test("F labels each tab on screen with a home-row key, in reading order", async () => {
  fileOneTabEach();
  fake.addTab({ title: "Article" });
  const document = await openDashboard();

  press(document, "f");
  assert.deepEqual(shownJumpLabels(document), [["Deck", "A"], ["Plan", "S"], ["Expenses", "D"]], "not the hidden Inbox");

  press(document, "Escape");
  press(document, "i");
  press(document, "f");
  assert.deepEqual(shownJumpLabels(document), [
    ["Deck", "A"],
    ["Plan", "S"],
    ["Expenses", "D"],
    ["Article", "F"]
  ]);
});

// Files tabs titled "Tab 1", "Tab 2", … in Do Now.
function fileInDoNow(count) {
  const tabs = Array.from({ length: count }, (_, index) => fake.addTab({ title: `Tab ${index + 1}` }));
  fake.addGroup({ tabIds: tabs.map((tab) => tab.id), title: "🔥 Do Now", color: "red" });
  return tabs;
}

test("typing a jump label puts the cursor on its tab without opening it", async () => {
  const tabs = fileInDoNow(8);
  const document = await openDashboard();
  assert.equal(cursorTitle(document), "Tab 1");

  press(document, "f");
  press(document, "j");

  assert.equal(cursorTitle(document), "Tab 7");
  assert.deepEqual(shownJumpLabels(document), []);
  await settle();
  assert.ok(fake.hasTab(dashboardTab.id));
  assert.equal(fake.tab(tabs[6].id).active, false);
});

test("Esc stops jumping and leaves the cursor where it was", async () => {
  fileInDoNow(3);
  const document = await openDashboard();
  pressDigit(document, 1, { shiftKey: true });
  press(document, "j");
  press(document, "f");

  press(document, "Escape");

  assert.deepEqual(shownJumpLabels(document), []);
  assert.equal(cursorTitle(document), "Tab 2");
  assert.deepEqual(visibleQuadrants(document), ["do"], "the quadrant stays expanded");
  press(document, "a");
  assert.equal(cursorTitle(document), "Tab 2", "a label key does nothing once jumping has stopped");
});

test("after the first key of a two-key label, only the labels it begins stay, and the second key jumps", async () => {
  fileInDoNow(10);
  const document = await openDashboard();
  press(document, "f");
  assert.deepEqual(shownJumpLabels(document).slice(7), [["Tab 8", "K"], ["Tab 9", "LA"], ["Tab 10", "LS"]]);

  press(document, "l");
  assert.deepEqual(shownJumpLabels(document), [["Tab 9", "LA"], ["Tab 10", "LS"]]);
  const typed = [...document.querySelectorAll(".jump-label .typed")].map((key) => key.textContent);
  assert.deepEqual(typed, ["L", "L"], "the key already typed is marked");

  press(document, "s");
  assert.equal(cursorTitle(document), "Tab 10");
  assert.deepEqual(shownJumpLabels(document), []);
});

test("Backspace takes back the first key of a two-key label", async () => {
  fileInDoNow(10);
  const document = await openDashboard();
  press(document, "j");
  press(document, "f");
  press(document, "l");

  press(document, "Backspace");

  assert.equal(shownJumpLabels(document).length, 10);
  assert.equal(document.querySelector(".jump-label .typed")?.textContent, "");
  press(document, "a");
  assert.equal(cursorTitle(document), "Tab 1");
});

test("while jumping, keys that match no label are ignored and no other action runs", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();
  press(document, "f");

  press(document, "x");
  pressDigit(document, 1);
  press(document, "?");
  press(document, "Enter");
  await settle();

  assert.ok(fake.hasTab(deck.id));
  assert.equal(fake.groupOf(deck.id).title, "🔥 Do Now");
  assert.equal(document.getElementById("key-help").hidden, true);
  assert.ok(fake.hasTab(dashboardTab.id));
  assert.equal(shownJumpLabels(document).length, 3, "still jumping");
  press(document, "s");
  assert.equal(cursorTitle(document), "Plan");
});

test("rows out of view get no label, so the rows in view keep the short labels", async () => {
  const tabs = fileInDoNow(4);
  const document = await openDashboard();
  const placeAt = (node, top, bottom) => (node.getBoundingClientRect = () => ({ top, bottom }));
  placeAt(section(document, "do").querySelector(".tabs"), 0, 2000);
  placeAt(row(document, tabs[0].id), -44, 0); // scrolled up out of the list
  placeAt(row(document, tabs[1].id), 0, 44);
  placeAt(row(document, tabs[2].id), 724, 768);
  placeAt(row(document, tabs[3].id), 768, 812); // below the window, which is 768px tall

  press(document, "f");

  assert.deepEqual(shownJumpLabels(document), [["Tab 2", "A"], ["Tab 3", "S"]]);
});

test("a redraw while jumping keeps each row's label, and new rows get none", async () => {
  const tabs = fileInDoNow(3);
  const document = await openDashboard();
  press(document, "f");

  const added = fake.addTab({ title: "New" });
  await fake.chrome.tabs.group({ tabIds: [added.id], groupId: fake.groupOf(tabs[0].id).id });
  await until(() => shownTitles(document, "do").includes("New"), "the redraw");

  assert.deepEqual(shownJumpLabels(document), [["Tab 1", "A"], ["Tab 2", "S"], ["Tab 3", "D"]]);
  press(document, "s");
  assert.equal(cursorTitle(document), "Tab 2");
});

test("a click or leaving the window ends jumping", async () => {
  fileOneTabEach();
  fake.addTab({ title: "Article" });
  const document = await openDashboard();
  const view = document.defaultView;

  press(document, "f");
  document.getElementById("inbox-toggle").click();
  assert.deepEqual(shownJumpLabels(document), []);
  assert.equal(section(document, "inbox").hidden, false, "the click still does what it does");

  press(document, "f");
  view.dispatchEvent(new view.FocusEvent("blur"));
  assert.deepEqual(shownJumpLabels(document), []);
});

test("F with no tab on screen does nothing", async () => {
  fake.addTab({ title: "Article" });
  const document = await openDashboard();

  press(document, "f");
  press(document, "i");

  assert.equal(section(document, "inbox").hidden, false, "I still opens the Inbox");
  assert.equal(document.getElementById("status").textContent, "");
});

test("while jumping, the status line says how to jump and how to cancel", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const status = document.getElementById("status");

  press(document, "f");
  assert.equal(status.textContent, "Type a label to jump to its tab · Esc cancels");
  press(document, "s");
  assert.equal(status.textContent, "");

  press(document, "f");
  press(document, "Escape");
  assert.equal(status.textContent, "");
});

test("while jumping, keys held with Ctrl, Alt or ⌘ still go to the browser", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  press(document, "f");

  for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
    const event = new document.defaultView.KeyboardEvent("keydown", { key: "s", bubbles: true, cancelable: true, [modifier]: true });
    document.activeElement.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false, modifier);
  }
  assert.equal(cursorTitle(document), "Deck");
  assert.equal(shownJumpLabels(document).length, 3);
});

test("F labels tabs with the saved jump keys", async () => {
  await fake.chrome.storage.sync.set({ jumpKeys: "jk" });
  fileInDoNow(3);
  const document = await openDashboard();

  press(document, "f");
  assert.deepEqual(shownJumpLabels(document), [["Tab 1", "J"], ["Tab 2", "KJ"], ["Tab 3", "KK"]]);
  press(document, "k");
  press(document, "j");
  assert.equal(cursorTitle(document), "Tab 2");
});

test("changed jump keys apply without reloading the dashboard", async () => {
  fileInDoNow(2);
  const document = await openDashboard();
  const queriesBefore = fake.calls("tabs.query");

  await fake.chrome.storage.sync.set({ jumpKeys: "qw" });
  await until(() => fake.calls("tabs.query") > queriesBefore, "the redraw");
  await settle();

  press(document, "f");
  assert.deepEqual(shownJumpLabels(document), [["Tab 1", "Q"], ["Tab 2", "W"]]);
});

test("saved jump keys that break the rules fall back to the home row", async () => {
  fileInDoNow(3);
  for (const saved of ["a", "ss", 42]) {
    await fake.chrome.storage.sync.set({ jumpKeys: saved });
    const document = await openDashboard();

    press(document, "f");

    assert.deepEqual(shownJumpLabels(document), [["Tab 1", "A"], ["Tab 2", "S"], ["Tab 3", "D"]], String(saved));
  }
});

test("with 2 jump keys, at most 4 tabs get a label, never three keys", async () => {
  await fake.chrome.storage.sync.set({ jumpKeys: "jk" });
  fileInDoNow(5);
  const document = await openDashboard();

  press(document, "f");

  assert.deepEqual(shownJumpLabels(document), [["Tab 1", "JJ"], ["Tab 2", "JK"], ["Tab 3", "KJ"], ["Tab 4", "KK"]]);
});

function emptyHint(document, key) {
  const hint = section(document, key).querySelector(".empty");
  return hint && !hint.hidden ? hint.textContent : null;
}

test("an empty quadrant says which key files a tab there", async () => {
  const [deck] = fileOneTabEach();
  const document = await openDashboard();

  assert.equal(emptyHint(document, "do"), null);
  assert.equal(emptyHint(document, "eliminate"), "Nothing here. Press 4 on a tab to file it here.");

  await fake.chrome.tabs.ungroup(deck.id);
  await until(() => emptyHint(document, "do") !== null, "Do Now to empty");
  assert.equal(emptyHint(document, "do"), "Nothing here. Press 1 on a tab to file it here.");
});

test("an empty Inbox says there is nothing to sort", async () => {
  fileOneTabEach();
  const document = await openDashboard();

  assert.equal(emptyHint(document, "inbox"), "Nothing to sort.");
});

test("while the page doesn't have focus, the key bar offers a button that brings the keys in", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const view = document.defaultView;
  const wake = document.getElementById("keys-asleep");
  assert.equal(wake.hidden, true);

  view.dispatchEvent(new view.FocusEvent("blur"));
  assert.equal(wake.hidden, false);
  assert.equal(wake.tagName, "BUTTON");
  assert.equal(wake.textContent, "Use the keys here");
  assert.ok(document.body.classList.contains("keys-asleep"));

  view.dispatchEvent(new view.FocusEvent("focus"));
  assert.equal(wake.hidden, true);
  assert.ok(!document.body.classList.contains("keys-asleep"));
});

test("with no cursor, J and K bring it back to its tab instead of starting over", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  press(document, "j");
  press(document, "j");
  assert.equal(cursorTitle(document), "Expenses");

  document.activeElement.blur();
  press(document, "j");

  assert.equal(cursorTitle(document), "Expenses");
});

test("with no cursor, ⇧J brings it back to its tab instead of moving", async () => {
  fileTabsInThreeQuadrants();
  const document = await openDashboard();
  press(document, "J", { shiftKey: true });
  assert.equal(cursorTitle(document), "Plan");

  document.activeElement.blur();
  press(document, "J", { shiftKey: true });

  assert.equal(cursorTitle(document), "Plan");
});

test("opening a tab closes the dashboard", async () => {
  const target = fake.addTab({ windowId: 2, title: "Spec" });
  const document = await openDashboard();
  const dashboard = dashboardTab;

  row(document, target.id).click();
  await until(() => !fake.hasTab(dashboard.id), "the dashboard to close");

  assert.ok(fake.tab(target.id).active);
  assert.equal(fake.focusedWindow(), 2);
});

test("when switching fails, the dashboard stays open and says why", async () => {
  const target = fake.addTab({ title: "Spec" });
  fake.addGroup({ tabIds: [target.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  const dashboard = dashboardTab;
  fake.failNext("tabs.update", new Error("Tabs cannot be edited right now (user may be dragging a tab)."));

  press(document, "Enter");
  await until(() => document.getElementById("status").textContent !== "", "a status message");

  assert.equal(document.getElementById("status").textContent, "Tabs cannot be edited right now (user may be dragging a tab).");
  assert.ok(fake.hasTab(dashboard.id));
  assert.equal(fake.tab(target.id).active, false);
});

test("on first run, the empty quadrants don't ask for a key press with no tab in sight", async () => {
  fake.addTab({ title: "Article" });
  const document = await openDashboard();

  assert.equal(emptyHint(document, "schedule"), "Nothing here yet.");

  press(document, "i");
  assert.equal(emptyHint(document, "schedule"), "Nothing here. Press 2 on a tab to file it here.");
});

test("the wake button puts the cursor back on its tab, without opening anything", async () => {
  fileOneTabEach();
  const document = await openDashboard();
  const dashboard = dashboardTab;
  press(document, "j");
  document.activeElement.blur();
  const view = document.defaultView;
  view.dispatchEvent(new view.FocusEvent("blur"));

  document.getElementById("keys-asleep").click();

  assert.equal(cursorTitle(document), "Plan");
  await settle();
  assert.ok(fake.hasTab(dashboard.id));
});

test("opening the Inbox with no cursor puts the cursor on its first tab", async () => {
  fake.addTab({ title: "Article" });
  fake.addTab({ title: "Weather" });
  const document = await openDashboard();
  assert.equal(cursorTitle(document), null);

  press(document, "i");

  assert.equal(cursorTitle(document), "Article");
});

test("opening the Inbox leaves a cursor that's already on a tab where it is", async () => {
  fileOneTabEach();
  fake.addTab({ title: "Article" });
  const document = await openDashboard();
  assert.equal(cursorTitle(document), "Deck");

  press(document, "i");

  assert.equal(cursorTitle(document), "Deck");
});

test("each row shows its page's icon from Chrome's favicon cache", async () => {
  const deck = fake.addTab({ title: "Deck", url: "https://docs.example.org/deck?id=7" });
  const notes = fake.addTab({ title: "Notes", url: "https://notes.example.org/" });
  fake.addGroup({ tabIds: [deck.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  press(document, "i");

  for (const tab of [deck, notes]) {
    const icon = row(document, tab.id).firstElementChild;
    assert.ok(icon.matches("img.favicon"), `${tab.title}: the icon leads the row`);
    assert.equal(icon.alt, "");
    const [path, query] = icon.src.split("?");
    assert.equal(path, "chrome-extension://fake/_favicon/");
    const parameters = new URLSearchParams(query);
    assert.equal(parameters.get("pageUrl"), tab.url);
    assert.equal(parameters.get("size"), "32");
  }
});

test("an icon that can't load leaves its space blank", async () => {
  const deck = fake.addTab({ title: "Deck" });
  fake.addGroup({ tabIds: [deck.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  const icon = row(document, deck.id).querySelector(".favicon");
  assert.ok(!icon.classList.contains("missing"));

  icon.dispatchEvent(new document.defaultView.Event("error"));

  assert.ok(icon.classList.contains("missing"));
});

function searchField(document) {
  return document.getElementById("search-field");
}

// Fills the search field as typing would; jsdom doesn't type from key events.
function typeSearch(document, text) {
  const field = searchField(document);
  field.value = text;
  field.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
}

function visibleTitles(document) {
  return [...document.querySelectorAll("li.tab")]
    .filter((tabRow) => !tabRow.closest("[hidden]"))
    .map((tabRow) => tabRow.querySelector(".title").textContent);
}

test("/ opens the search line in place of the legend", async () => {
  fileOneTabEach();
  const document = await openDashboard();

  const event = press(document, "/");

  assert.equal(event.defaultPrevented, true, "the / isn't typed into the field");
  assert.equal(document.getElementById("search").hidden, false);
  assert.equal(document.activeElement, searchField(document));
  assert.equal(document.querySelector(".legend").hidden, true);
  assert.equal(document.getElementById("key-help-toggle").hidden, true);
  assert.equal(document.getElementById("status").hidden, true);
  assert.equal(document.getElementById("inbox-toggle").hidden, false);
});

// Three tabs in Do Now with distinct titles and hosts.
function fileThreeToSearch() {
  const tabs = [
    fake.addTab({ title: "Q3 board deck", url: "https://docs.example.com/deck" }),
    fake.addTab({ title: "Invoice 2291", url: "https://billing.example.com/2291" }),
    fake.addTab({ title: "News", url: "https://news.example.org/" })
  ];
  fake.addGroup({ tabIds: tabs.map((tab) => tab.id), title: "🔥 Do Now", color: "red" });
  return tabs;
}

test("typing a search hides the tabs that don't match", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");

  typeSearch(document, "DECK");
  assert.deepEqual(visibleTitles(document), ["Q3 board deck"]);

  typeSearch(document, "billing");
  assert.deepEqual(visibleTitles(document), ["Invoice 2291"], "the host counts too");

  typeSearch(document, "");
  assert.deepEqual(visibleTitles(document), ["Q3 board deck", "Invoice 2291", "News"]);
});

test("keys typed in the search field don't act on tabs", async () => {
  const [deck] = fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");

  const keys = [["j"], ["k"], ["f"], ["x"], ["i"], ["?"], ["/"], ["J", { shiftKey: true }], ["1", { code: "Digit1" }], ["0", { code: "Digit0" }], ["!", { code: "Digit1", shiftKey: true }]];
  for (const [key, options] of keys) {
    assert.equal(press(document, key, options).defaultPrevented, false, key);
  }
  await settle();

  assert.equal(document.activeElement, searchField(document));
  assert.deepEqual(shownJumpLabels(document), []);
  assert.equal(section(document, "inbox").hidden, false, "I leaves the Inbox the search opened");
  assert.equal(document.getElementById("key-help").hidden, true);
  assert.deepEqual(visibleQuadrants(document), ["do", "schedule", "delegate", "eliminate"]);
  assert.equal(fake.calls("tabs.remove"), 0);
  assert.equal(fake.groupOf(deck.id).title, "🔥 Do Now");
});

test("Esc while searching clears the search and gives back the legend", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "j");
  press(document, "/");
  typeSearch(document, "news");

  const event = press(document, "Escape");

  assert.equal(event.defaultPrevented, true);
  assert.equal(document.getElementById("search").hidden, true);
  assert.equal(searchField(document).value, "");
  assert.deepEqual(visibleTitles(document), ["Q3 board deck", "Invoice 2291", "News"]);
  assert.equal(document.querySelector(".legend").hidden, false);
  assert.equal(document.getElementById("key-help-toggle").hidden, false);
  assert.equal(document.getElementById("status").hidden, false);
  assert.equal(cursorTitle(document), "Invoice 2291", "the cursor goes back to its tab");
});

test("a search survives a live update", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "deck");

  const notes = fake.addTab({ title: "Deck notes", url: "https://notes.example.com/" });
  const weather = fake.addTab({ title: "Weather" });
  fake.addGroup({ tabIds: [notes.id, weather.id], title: "📅 Schedule", color: "blue" });
  await until(() => rows(document, "schedule").length === 2, "the new tabs to show");

  assert.deepEqual(visibleTitles(document), ["Q3 board deck", "Deck notes"]);
  assert.equal(document.activeElement, searchField(document), "typing carries on");
});

function searchMarker(document) {
  const marker = document.getElementById("search-marker");
  return marker.hidden ? null : marker.textContent;
}

test("Enter applies the search and puts the cursor on the first match", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "news");

  const event = press(document, "Enter");

  assert.equal(event.defaultPrevented, true);
  assert.equal(document.getElementById("search").hidden, true);
  assert.equal(document.querySelector(".legend").hidden, false);
  assert.equal(document.getElementById("key-help-toggle").hidden, false);
  assert.equal(document.getElementById("status").hidden, false);
  assert.equal(searchMarker(document), "/news · 1");
  assert.deepEqual(visibleTitles(document), ["News"]);
  assert.equal(cursorTitle(document), "News");
});

test("Enter with no matches does nothing, and Enter on an empty search closes the line", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "j");
  press(document, "/");

  typeSearch(document, "zzz");
  press(document, "Enter");
  assert.equal(document.getElementById("search").hidden, false);
  assert.equal(document.activeElement, searchField(document));

  typeSearch(document, "");
  press(document, "Enter");
  assert.equal(document.getElementById("search").hidden, true);
  assert.equal(searchMarker(document), null);
  assert.equal(cursorTitle(document), "Invoice 2291", "the cursor stays on its tab");
});

test("Enter while composing text doesn't apply the search", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "news");

  const event = press(document, "Enter", { isComposing: true });

  assert.equal(event.defaultPrevented, false);
  assert.equal(document.getElementById("search").hidden, false);
  assert.equal(document.activeElement, searchField(document));
});

test("/ goes back into an applied search to edit it", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "news");
  press(document, "Enter");

  press(document, "/");

  assert.equal(document.getElementById("search").hidden, false);
  assert.equal(document.activeElement, searchField(document));
  assert.equal(searchField(document).value, "news");
  assert.equal(searchMarker(document), null);
  assert.deepEqual(visibleTitles(document), ["News"]);
});

test("Esc clears an applied search after the key list and before an expanded quadrant", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  pressDigit(document, 1, { shiftKey: true });
  press(document, "/");
  typeSearch(document, "news");
  press(document, "Enter");
  press(document, "?");

  press(document, "Escape");
  assert.equal(document.getElementById("key-help").hidden, true);
  assert.equal(searchMarker(document), "/news · 1");

  press(document, "Escape");
  assert.equal(searchMarker(document), null);
  assert.deepEqual(visibleTitles(document), ["Q3 board deck", "Invoice 2291", "News"]);
  assert.deepEqual(visibleQuadrants(document), ["do"]);
  assert.equal(cursorTitle(document), "News", "the cursor stays on its tab");

  press(document, "Escape");
  assert.deepEqual(visibleQuadrants(document), ["do", "schedule", "delegate", "eliminate"]);
});

test("after Enter, moving and jumping reach only the matching tabs", async () => {
  fileThreeToSearch();
  const weather = fake.addTab({ title: "Weather", url: "https://weather.example.net/" });
  fake.addGroup({ tabIds: [weather.id], title: "📅 Schedule", color: "blue" });
  const notes = fake.addTab({ title: "Deck notes", url: "https://notes.example.net/" });
  fake.addGroup({ tabIds: [notes.id], title: "👥 Delegate", color: "yellow" });
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "deck");
  press(document, "Enter");
  assert.equal(cursorTitle(document), "Q3 board deck");

  press(document, "j");
  assert.equal(cursorTitle(document), "Deck notes");
  press(document, "k");
  assert.equal(cursorTitle(document), "Q3 board deck");
  press(document, "J", { shiftKey: true });
  assert.equal(cursorTitle(document), "Deck notes", "a quadrant with no matches is skipped");

  press(document, "f");
  assert.deepEqual(shownJumpLabels(document), [["Q3 board deck", "A"], ["Deck notes", "S"]]);
});

test("clicking away from the search field keeps the search applied", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "news");

  document.hasFocus = () => false;
  searchField(document).blur();
  assert.equal(document.getElementById("search").hidden, false, "switching windows leaves the line as it was");

  searchField(document).focus();
  document.hasFocus = () => true;
  searchField(document).blur();
  assert.equal(document.getElementById("search").hidden, true);
  assert.equal(searchMarker(document), "/news · 1");
  assert.deepEqual(visibleTitles(document), ["News"]);
});

test("the Inbox opens for a search and goes back when it's cleared", async () => {
  const deck = fake.addTab({ title: "Q3 board deck" });
  fake.addGroup({ tabIds: [deck.id], title: "🔥 Do Now", color: "red" });
  fake.addTab({ title: "Deck shopping list" });
  const document = await openDashboard();
  const inbox = section(document, "inbox");
  assert.equal(inbox.hidden, true);

  press(document, "/");
  assert.equal(inbox.hidden, false);
  assert.equal(document.getElementById("inbox-toggle").getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement, searchField(document), "typing carries on in the field");
  typeSearch(document, "deck");
  assert.deepEqual(visibleTitles(document), ["Q3 board deck", "Deck shopping list"]);

  press(document, "Escape");
  assert.equal(inbox.hidden, true);

  press(document, "/");
  typeSearch(document, "deck");
  press(document, "Enter");
  press(document, "i");
  press(document, "i");
  press(document, "Escape");
  assert.equal(inbox.hidden, false, "an Inbox you toggled during the search stays as you left it");
});

test("the cursor never lands on a tab the search hides", async () => {
  const [, invoice] = fileThreeToSearch();
  fake.addTab({ title: "Weather" });
  fake.addTab({ title: "News digest" });
  const document = await openDashboard();
  press(document, "j");
  assert.equal(cursorTitle(document), "Invoice 2291");
  press(document, "/");
  typeSearch(document, "news");
  searchField(document).blur();

  press(document, "j");
  assert.equal(cursorTitle(document), "News", `not the hidden ${fake.tab(invoice.id).title}`);

  press(document, "i");
  document.activeElement.blur();
  press(document, "i");
  assert.equal(cursorTitle(document), "News digest", "not the hidden Weather");
});

test("a live update during a search keeps the cursor off hidden tabs", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "j");
  press(document, "/");
  typeSearch(document, "news");
  searchField(document).blur();

  fake.addTab({ title: "Weather" });
  await until(() => rows(document, "inbox").length === 1);

  assert.equal(cursorTitle(document), "News", "not the hidden Invoice 2291");
});

test("X on a match moves the cursor to the next match", async () => {
  fileThreeToSearch();
  const notes = fake.addTab({ title: "Deck notes", url: "https://notes.example.net/" });
  fake.addGroup({ tabIds: [notes.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  press(document, "/");
  typeSearch(document, "deck");
  press(document, "Enter");

  press(document, "x");
  await until(() => !visibleTitles(document).includes("Q3 board deck"));

  assert.deepEqual(visibleTitles(document), ["Deck notes"]);
  assert.equal(cursorTitle(document), "Deck notes", "not the hidden Invoice 2291");
});

test("clicking away from an empty search gives the Inbox back", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  assert.equal(section(document, "inbox").hidden, false);

  searchField(document).blur();

  assert.equal(document.getElementById("search").hidden, true);
  assert.equal(section(document, "inbox").hidden, true);
});

function counts(document) {
  return Object.fromEntries(
    ["do", "schedule", "delegate", "eliminate", "inbox"].map((key) => [key, section(document, key).querySelector(".count").textContent])
  );
}

test("a search counts only the matching tabs in each section", async () => {
  fileThreeToSearch();
  const notes = fake.addTab({ title: "Deck notes", url: "https://notes.example.net/" });
  fake.addGroup({ tabIds: [notes.id], title: "👥 Delegate", color: "yellow" });
  fake.addTab({ title: "Deck shopping list" });
  fake.addTab({ title: "Weather" });
  const document = await openDashboard();
  press(document, "/");

  typeSearch(document, "deck");
  assert.deepEqual(counts(document), { do: "1", schedule: "0", delegate: "1", eliminate: "0", inbox: "1" });

  press(document, "Escape");
  assert.deepEqual(counts(document), { do: "3", schedule: "0", delegate: "1", eliminate: "0", inbox: "2" });
});

// Each section's empty-state text, or null where none is shown.
function emptyHints(document) {
  return Object.fromEntries(
    ["do", "schedule", "delegate", "eliminate", "inbox"].map((key) => {
      const hint = section(document, key).querySelector(".empty");
      return [key, hint.hidden ? null : hint.textContent];
    })
  );
}

test("sections with no matches say so, and Do Now's no-focus message gives way", async () => {
  const notes = fake.addTab({ title: "Deck notes", url: "https://notes.example.net/" });
  fake.addGroup({ tabIds: [notes.id], title: "👥 Delegate", color: "yellow" });
  fake.addTab({ title: "Weather" });
  const document = await openDashboard();
  const noFocus = document.getElementById("no-focus");
  assert.equal(noFocus.hidden, false);
  press(document, "/");
  typeSearch(document, "deck");

  const searching = { do: "No matches.", schedule: "No matches.", delegate: null, eliminate: "No matches.", inbox: "No matches." };
  assert.deepEqual(emptyHints(document), searching);
  assert.equal(noFocus.hidden, true);

  press(document, "Enter");
  press(document, "i");
  press(document, "i");
  assert.deepEqual(emptyHints(document), searching, "toggling the Inbox keeps the search's hints");

  press(document, "Escape");
  assert.equal(noFocus.hidden, false);
  assert.deepEqual(emptyHints(document), {
    do: null,
    schedule: "Nothing here. Press 2 on a tab to file it here.",
    delegate: null,
    eliminate: "Nothing here. Press 4 on a tab to file it here.",
    inbox: null
  });
});

test("the search line counts the matches as you type", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");
  const count = () => document.getElementById("search-count").textContent;

  assert.equal(count(), "");
  typeSearch(document, "e");
  assert.equal(count(), "3 matches");
  typeSearch(document, "news");
  assert.equal(count(), "1 match");
  typeSearch(document, "zzz");
  assert.equal(count(), "No matches");
});

test("Close all during a search closes only the matching tabs", async () => {
  const doomed = [fake.addTab({ title: "Old deck" }), fake.addTab({ title: "Deck draft v1" })];
  const kept = fake.addTab({ title: "Weather" });
  fake.addGroup({ tabIds: [...doomed, kept].map((tab) => tab.id), title: "🗑️ Eliminate", color: "grey" });
  const document = await openDashboard();
  const closeAll = document.getElementById("close-eliminate");
  press(document, "/");
  typeSearch(document, "news");
  assert.equal(closeAll.disabled, true, "nothing in Eliminate matches");
  typeSearch(document, "deck");
  assert.equal(closeAll.disabled, false);
  press(document, "Enter");

  closeAll.click();
  assert.match(document.getElementById("confirm-close").textContent, /Close 2 matching tabs\?/);
  const status = await clickAndWaitForStatus(document, document.getElementById("confirm-close-yes"));

  assert.equal(status.textContent, "Closed 2 tabs");
  assert.ok(doomed.every((tab) => !fake.hasTab(tab.id)));
  assert.ok(fake.hasTab(kept.id));
});

// The marked letters in a Do Now row's title or host.
function marks(document, title, part) {
  const shown = [...section(document, "do").querySelectorAll("li.tab")].find(
    (li) => li.querySelector(".title").textContent === title
  );
  return [...shown.querySelectorAll(`.${part} mark`)].map((mark) => mark.textContent);
}

test("matched letters are marked in the title and host, until the search is cleared", async () => {
  fileThreeToSearch();
  const document = await openDashboard();
  press(document, "/");

  typeSearch(document, "qbd docs");
  assert.deepEqual(marks(document, "Q3 board deck", "title"), ["Q", "b", "d"]);
  assert.deepEqual(marks(document, "Q3 board deck", "host"), ["docs"]);
  assert.deepEqual(rows(document, "do")[0], { title: "Q3 board deck", host: "docs.example.com" }, "the text reads as before");

  press(document, "Escape");
  assert.deepEqual(marks(document, "Q3 board deck", "title"), []);
  assert.deepEqual(marks(document, "Q3 board deck", "host"), []);
});

test("a title that looks like markup stays text when marked", async () => {
  const title = `<img src=x onerror="alert(1)"> & <b>bold</b>`;
  const tab = fake.addTab({ title, url: "https://evil.example/" });
  fake.addGroup({ tabIds: [tab.id], title: "🔥 Do Now", color: "red" });
  const document = await openDashboard();
  press(document, "/");

  typeSearch(document, "img bold");

  const shown = row(document, tab.id);
  assert.equal(shown.querySelector(".title").textContent, title);
  assert.deepEqual([...shown.querySelector(".title").children].map((child) => child.tagName), ["MARK", "MARK"]);
  assert.deepEqual(marks(document, title, "title"), ["img", "bold"]);
});
