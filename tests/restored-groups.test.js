import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { installFakeChrome } from "./fake-chrome.js";

let fake;
let instance = 0;

// background.js registers its listeners on import, so each test imports a
// fresh copy against a fresh fake.
beforeEach(async () => {
  fake = installFakeChrome();
  instance += 1;
  await import(`../extension/background.js?instance=${instance}`);
});

// Background work a test started must finish before the next test installs a
// new fake, or it would run against that one.
afterEach(() => fake.settle());

async function file(tab, quadrantKey) {
  await fake.chrome.commands.onCommand.dispatch(`quadrant-${quadrantKey}`, tab);
  await fake.settle();
}

async function startChrome() {
  await fake.chrome.runtime.onStartup.dispatch();
  await fake.settle();
}

test("a group restored at startup gets back its quadrant's name and colour", async () => {
  const [first, second] = [fake.addTab(), fake.addTab()];
  await file(first, "do");
  await file(second, "do");

  fake.restoreSession();
  await startChrome();

  const group = fake.groupOf(first.id);
  assert.equal(group.title, "🔥 Do Now");
  assert.equal(group.color, "red");
  assert.equal(fake.groupOf(second.id).id, group.id);
});

// Chrome fires onStartup first, then recreates the last session's tabs and groups.
test("a group restored just after startup is named too", async () => {
  const filed = fake.addTab({ url: "https://example.com/plan" });
  await file(filed, "do");
  await fake.chrome.tabs.remove(filed.id);

  await startChrome();
  const restored = fake.addTab({ url: "https://example.com/plan" });
  fake.addGroup({ tabIds: [restored.id] });
  await fake.settle();

  assert.equal(fake.groupOf(restored.id).title, "🔥 Do Now");
});

// After the startup period, only a group whose tabs all just opened counts as
// reopened by Chrome.
test("a group made by hand from tabs already open stays unnamed", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const open = fake.addTab({ url: "https://example.com/plan" });
  const closed = fake.addTab({ url: "https://example.com/notes" });
  await file(open, "do");
  await file(closed, "do");
  await fake.chrome.tabs.remove(closed.id);

  await startChrome();
  t.mock.timers.tick(10_000);
  const reopened = fake.addTab({ url: "https://example.com/notes" });
  fake.addGroup({ tabIds: [open.id, reopened.id] });
  await fake.settle();

  assert.equal(fake.groupOf(open.id).title, "");
});

test("a restored group takes the quadrant of more than half its pages", async () => {
  const [a, b, c, d, never] = [fake.addTab(), fake.addTab(), fake.addTab(), fake.addTab(), fake.addTab()];
  for (const tab of [a, b, d]) await file(tab, "do");
  await file(c, "schedule");
  const mostlyDo = fake.addGroup({ tabIds: [a.id, b.id, c.id] });
  const halfFiled = fake.addGroup({ tabIds: [d.id, never.id] });

  await startChrome();

  assert.equal(fake.groupOf(a.id).title, "🔥 Do Now");
  assert.equal(fake.groupOf(a.id).id, mostlyDo.id);
  assert.equal(fake.groupOf(d.id).title, "");
  assert.equal(fake.groupOf(d.id).id, halfFiled.id);
});

test("groups with a name are left alone at startup", async () => {
  const [first, second] = [fake.addTab(), fake.addTab()];
  await file(first, "do");
  await file(second, "do");
  fake.addGroup({ tabIds: [first.id, second.id], title: "Research", color: "green" });

  await startChrome();

  assert.equal(fake.groupOf(first.id).title, "Research");
  assert.equal(fake.groupOf(first.id).color, "green");
});

test("a tab taken out of its quadrant no longer names a restored group", async () => {
  const [toggledOut, removed] = [fake.addTab(), fake.addTab()];
  await file(toggledOut, "do");
  await file(removed, "do");
  await file(toggledOut, "do");
  await fake.chrome.commands.onCommand.dispatch("quadrant-remove", removed);
  fake.addGroup({ tabIds: [toggledOut.id] });
  fake.addGroup({ tabIds: [removed.id] });

  await startChrome();

  assert.equal(fake.groupOf(toggledOut.id).title, "");
  assert.equal(fake.groupOf(removed.id).title, "");
});

test("a filed tab's new address names its restored group", async () => {
  const tab = fake.addTab({ url: "https://mail.example.com/inbox" });
  await file(tab, "do");
  fake.navigate(tab.id, "https://mail.example.com/thread/42");
  await fake.settle();

  fake.restoreSession();
  await startChrome();

  assert.equal(fake.groupOf(tab.id).title, "🔥 Do Now");
});

test("a tab dragged into a quadrant's group by hand names its restored group", async () => {
  const [filed, dragged] = [fake.addTab(), fake.addTab()];
  await file(filed, "do");
  // Dragging the tab into the group in the tab strip.
  await fake.chrome.tabs.group({ tabIds: [dragged.id], groupId: fake.groupOf(filed.id).id });
  await fake.settle();

  fake.restoreSession();
  await startChrome();

  assert.equal(fake.groupOf(dragged.id).title, "🔥 Do Now");
});

// Ctrl+Shift+T, or a window reopened from History: Chrome opens the pages in
// new tabs and puts them in a new, unnamed group.
test("a group reopened later in the session gets its quadrant's name", async () => {
  const filed = fake.addTab({ url: "https://example.com/plan" });
  await file(filed, "do");
  await fake.chrome.tabs.remove(filed.id);

  const reopened = fake.addTab({ url: "https://example.com/plan" });
  fake.addGroup({ tabIds: [reopened.id] });
  await fake.settle();

  assert.equal(fake.groupOf(reopened.id).title, "🔥 Do Now");
  assert.equal(fake.groupOf(reopened.id).color, "red");
});

test("reopening a group leaves the user's other unnamed groups alone", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const mine = fake.addTab({ url: "https://example.com/plan" });
  const closed = fake.addTab({ url: "https://example.com/notes" });
  await file(mine, "do");
  await file(closed, "do");
  await fake.chrome.tabs.remove(closed.id);
  t.mock.timers.tick(10_000);
  fake.addGroup({ tabIds: [mine.id] });
  await fake.settle();

  const reopened = fake.addTab({ url: "https://example.com/notes" });
  fake.addGroup({ tabIds: [reopened.id] });
  await fake.settle();

  assert.equal(fake.groupOf(reopened.id).title, "🔥 Do Now");
  assert.equal(fake.groupOf(mine.id).title, "");
});
