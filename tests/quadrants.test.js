import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { installFakeChrome } from "./fake-chrome.js";
import {
  countTabsByQuadrant,
  listTabsByQuadrant,
  removeTabFromQuadrant,
  toggleTabQuadrant
} from "../extension/quadrants.js";

let fake;

beforeEach(() => {
  fake = installFakeChrome();
});

test("toggling an ungrouped tab creates the quadrant group with its title and colour", async () => {
  const tab = fake.addTab();

  const result = await toggleTabQuadrant(tab.id, "do");

  assert.equal(result, "added");
  const group = fake.groupOf(tab.id);
  assert.equal(group.title, "🔥 Do Now");
  assert.equal(group.color, "red");
});

test("toggling reuses the window's existing quadrant group", async () => {
  const first = fake.addTab();
  const second = fake.addTab();
  await toggleTabQuadrant(first.id, "do");

  await toggleTabQuadrant(second.id, "do");

  assert.equal(fake.groups(1).length, 1);
  assert.equal(fake.groupOf(second.id).id, fake.groupOf(first.id).id);
});

// The popup, the dashboard and the shortcuts each file on their own, so two
// filings can be in flight together.
test("two filings at once in one window create one quadrant group", async () => {
  const first = fake.addTab();
  const second = fake.addTab();

  await Promise.all([toggleTabQuadrant(first.id, "do"), toggleTabQuadrant(second.id, "do")]);

  assert.equal(fake.groups(1).length, 1);
  assert.equal(fake.groupOf(second.id).id, fake.groupOf(first.id).id);
});

test("a failed filing doesn't block the next one", async () => {
  const tab = fake.addTab();
  fake.failNext("tabs.group", new Error("Tabs cannot be edited right now (user may be dragging a tab)."));

  await assert.rejects(toggleTabQuadrant(tab.id, "do"), /Tabs cannot be edited right now/);
  await toggleTabQuadrant(tab.id, "do");

  assert.equal(fake.groupOf(tab.id).title, "🔥 Do Now");
});

test("quadrant groups are kept separate per window", async () => {
  const inFirstWindow = fake.addTab({ windowId: 1 });
  const inSecondWindow = fake.addTab({ windowId: 2 });
  await toggleTabQuadrant(inFirstWindow.id, "do");

  await toggleTabQuadrant(inSecondWindow.id, "do");

  assert.equal(fake.tab(inSecondWindow.id).windowId, 2);
  assert.equal(fake.groupOf(inSecondWindow.id).windowId, 2);
  assert.equal(fake.groupOf(inSecondWindow.id).title, "🔥 Do Now");
});

test("toggling a tab already in the quadrant ungroups it", async () => {
  const tab = fake.addTab();
  await toggleTabQuadrant(tab.id, "do");

  const result = await toggleTabQuadrant(tab.id, "do");

  assert.equal(result, "removed");
  assert.equal(fake.groupOf(tab.id), null);
});

test("toggling a tab in another quadrant moves it there", async () => {
  const tab = fake.addTab();
  await toggleTabQuadrant(tab.id, "do");

  const result = await toggleTabQuadrant(tab.id, "schedule");

  assert.equal(result, "added");
  assert.equal(fake.groupOf(tab.id).title, "📅 Schedule");
});

test("toggling a new tab page into a quadrant is refused", async () => {
  const newTab = fake.addTab({ url: "chrome://newtab/" });

  await assert.rejects(toggleTabQuadrant(newTab.id, "do"), { message: "This page can't be filed" });

  assert.equal(fake.groupOf(newTab.id), null);
});

test("toggling the extension's own pages into a quadrant is refused", async () => {
  for (const path of ["dashboard/dashboard.html", "options/options.html"]) {
    const page = fake.addTab({ url: fake.chrome.runtime.getURL(path) });

    await assert.rejects(toggleTabQuadrant(page.id, "do"), { message: "This page can't be filed" }, path);

    assert.equal(fake.groupOf(page.id), null, path);
  }
});

test("a page that can't be filed can still leave its quadrant but not move to another", async () => {
  const newTab = fake.addTab({ url: "chrome://newtab/" });
  fake.addGroup({ tabIds: [newTab.id], title: "🔥 Do Now", color: "red" });

  await assert.rejects(toggleTabQuadrant(newTab.id, "schedule"), { message: "This page can't be filed" });
  assert.equal(fake.groupOf(newTab.id).title, "🔥 Do Now");

  assert.equal(await toggleTabQuadrant(newTab.id, "do"), "removed");
  assert.equal(fake.groupOf(newTab.id), null);
});

test("other extensions' pages and other chrome pages can still be filed", async () => {
  for (const url of ["chrome-extension://suspender/suspended.html#uri=https://example.com/", "chrome://settings/"]) {
    const page = fake.addTab({ url });

    assert.equal(await toggleTabQuadrant(page.id, "do"), "added", url);
  }
});

test("a tab that is still loading is judged by the page it's loading", async () => {
  const leavingNewTab = fake.addTab({ url: "chrome://newtab/", pendingUrl: "https://example.com/" });
  const openingNewTab = fake.addTab({ url: "", pendingUrl: "chrome://newtab/" });

  assert.equal(await toggleTabQuadrant(leavingNewTab.id, "do"), "added");
  await assert.rejects(toggleTabQuadrant(openingNewTab.id, "do"), { message: "This page can't be filed" });
});

test("removing a tab in a quadrant ungroups it and reports the quadrant", async () => {
  const tab = fake.addTab();
  await toggleTabQuadrant(tab.id, "delegate");

  const removed = await removeTabFromQuadrant(tab.id);

  assert.equal(removed, "delegate");
  assert.equal(fake.groupOf(tab.id), null);
});

test("removing leaves a user-made group alone", async () => {
  const tab = fake.addTab();
  const userGroup = fake.addGroup({ tabIds: [tab.id], title: "Research" });

  const removed = await removeTabFromQuadrant(tab.id);

  assert.equal(removed, null);
  assert.equal(fake.groupOf(tab.id).id, userGroup.id);
});

test("changes to one tab apply in the order they were asked for", async () => {
  const tab = fake.addTab();
  await toggleTabQuadrant(tab.id, "do");

  const [, removed] = await Promise.all([toggleTabQuadrant(tab.id, "schedule"), removeTabFromQuadrant(tab.id)]);

  assert.equal(removed, "schedule");
  assert.equal(fake.groupOf(tab.id), null);
});

test("counts the tabs in each quadrant of a window", async () => {
  const doTabs = [fake.addTab(), fake.addTab()];
  const eliminateTab = fake.addTab();
  const otherWindowTab = fake.addTab({ windowId: 2 });
  for (const tab of doTabs) await toggleTabQuadrant(tab.id, "do");
  await toggleTabQuadrant(eliminateTab.id, "eliminate");
  await toggleTabQuadrant(otherWindowTab.id, "do");

  const counts = await countTabsByQuadrant(1);

  assert.deepEqual(counts, { do: 2, schedule: 0, delegate: 0, eliminate: 1 });
});

test("counts add up across duplicate quadrant groups", async () => {
  const [a, b, c] = [fake.addTab(), fake.addTab(), fake.addTab()];
  fake.addGroup({ tabIds: [a.id, b.id], title: "🔥 Do Now", color: "red" });
  fake.addGroup({ tabIds: [c.id], title: "🔥 Do Now", color: "red" });

  const counts = await countTabsByQuadrant(1);

  assert.deepEqual(counts, { do: 3, schedule: 0, delegate: 0, eliminate: 0 });
});

test("tabs in user-made groups aren't counted", async () => {
  const tab = fake.addTab();
  fake.addGroup({ tabIds: [tab.id], title: "Research" });

  const counts = await countTabsByQuadrant(1);

  assert.deepEqual(counts, { do: 0, schedule: 0, delegate: 0, eliminate: 0 });
});

test("toggling creates the group under the saved label", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "Today" } });
  const tab = fake.addTab();

  await toggleTabQuadrant(tab.id, "do");

  assert.equal(fake.groupOf(tab.id).title, "Today");
  assert.equal(fake.groupOf(tab.id).color, "red");
});

test("a group titled with the saved label is recognised as that quadrant", async () => {
  await fake.chrome.storage.sync.set({ labels: { schedule: "Later" } });
  const tab = fake.addTab();
  fake.addGroup({ tabIds: [tab.id], title: "Later", color: "blue" });

  assert.deepEqual(await countTabsByQuadrant(1), { do: 0, schedule: 1, delegate: 0, eliminate: 0 });
  assert.equal(await toggleTabQuadrant(tab.id, "schedule"), "removed");
});

test("a blank saved label falls back to the default", async () => {
  await fake.chrome.storage.sync.set({ labels: { do: "   " } });
  const tab = fake.addTab();

  await toggleTabQuadrant(tab.id, "do");

  assert.equal(fake.groupOf(tab.id).title, "🔥 Do Now");
});

function idsByQuadrant(lists) {
  return Object.fromEntries(Object.entries(lists).map(([key, tabs]) => [key, tabs.map((tab) => tab.id)]));
}

test("lists tabs from every window under their quadrant", async () => {
  const doInFirst = fake.addTab({ windowId: 1 });
  const doInSecond = fake.addTab({ windowId: 2 });
  const eliminate = fake.addTab({ windowId: 1 });
  await toggleTabQuadrant(doInFirst.id, "do");
  await toggleTabQuadrant(doInSecond.id, "do");
  await toggleTabQuadrant(eliminate.id, "eliminate");

  const lists = await listTabsByQuadrant();

  assert.deepEqual(idsByQuadrant(lists), {
    do: [doInFirst.id, doInSecond.id],
    schedule: [],
    delegate: [],
    eliminate: [eliminate.id],
    inbox: []
  });
});

test("ungrouped tabs and tabs in your own groups go to the inbox", async () => {
  const ungrouped = fake.addTab();
  const inUserGroup = fake.addTab({ windowId: 2 });
  fake.addGroup({ tabIds: [inUserGroup.id], title: "Research" });

  const lists = await listTabsByQuadrant();

  assert.deepEqual(idsByQuadrant(lists).inbox, [ungrouped.id, inUserGroup.id]);
});

test("new tabs and the extension's pages aren't listed or counted", async () => {
  const page = fake.addTab();
  fake.addTab({ url: "chrome://newtab/" });
  fake.addTab({ url: fake.chrome.runtime.getURL("options/options.html") });
  const filedDashboard = fake.addTab({ url: fake.chrome.runtime.getURL("dashboard/dashboard.html") });
  fake.addGroup({ tabIds: [filedDashboard.id], title: "🔥 Do Now", color: "red" });

  const lists = await listTabsByQuadrant();

  assert.deepEqual(idsByQuadrant(lists), { do: [], schedule: [], delegate: [], eliminate: [], inbox: [page.id] });
  assert.deepEqual(await countTabsByQuadrant(1), { do: 0, schedule: 0, delegate: 0, eliminate: 0 });
});
