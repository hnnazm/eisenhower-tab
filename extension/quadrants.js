// Eisenhower Matrix quadrants, backed by native tab groups. The groups are the
// only state: a tab's quadrant is whichever quadrant's label its group's title
// matches.
import { loadQuadrants } from "./config.js";
import { withGroupLock } from "./group-lock.js";

function quadrantKeyForTitle(quadrants, title) {
  return Object.keys(quadrants).find((key) => quadrants[key].title === title) ?? null;
}

async function quadrantOfTab(quadrants, tab) {
  if (tab.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return null;
  const group = await chrome.tabGroups.get(tab.groupId);
  return quadrantKeyForTitle(quadrants, group.title);
}

export async function getTabQuadrant(tab) {
  return quadrantOfTab(await loadQuadrants(), tab);
}

// Joins the window's existing group for the quadrant, or creates it.
async function addTabToQuadrant(tab, quadrant) {
  const [existing] = await chrome.tabGroups.query({ windowId: tab.windowId, title: quadrant.title });
  if (existing) {
    await chrome.tabs.group({ tabIds: [tab.id], groupId: existing.id });
    return;
  }
  const groupId = await chrome.tabs.group({ tabIds: [tab.id], createProperties: { windowId: tab.windowId } });
  await chrome.tabGroups.update(groupId, { title: quadrant.title, color: quadrant.color });
}

// New tab pages and this extension's own pages (the dashboard, settings)
// aren't work to triage, so they can't be filed. A tab still loading is judged
// by the page it's loading.
export function canFileTab(tab) {
  const url = tab.pendingUrl ?? tab.url;
  return url !== "chrome://newtab/" && !url.startsWith(chrome.runtime.getURL(""));
}

// Moves the tab into the quadrant, or takes it out if it is already there.
export function toggleTabQuadrant(tabId, quadrantKey) {
  return withGroupLock(async () => {
    const quadrants = await loadQuadrants();
    const tab = await chrome.tabs.get(tabId);
    if ((await quadrantOfTab(quadrants, tab)) === quadrantKey) {
      await chrome.tabs.ungroup(tab.id);
      return "removed";
    }
    if (!canFileTab(tab)) throw new Error("This page can't be filed");
    await addTabToQuadrant(tab, quadrants[quadrantKey]);
    return "added";
  });
}

// Takes the tab out of its quadrant. Groups that aren't quadrants are left
// alone. Returns the quadrant the tab left, or null.
export function removeTabFromQuadrant(tabId) {
  return withGroupLock(async () => {
    const tab = await chrome.tabs.get(tabId);
    const quadrantKey = await getTabQuadrant(tab);
    if (quadrantKey) await chrome.tabs.ungroup(tab.id);
    return quadrantKey;
  });
}

// Renames the groups of every quadrant whose label changed, in all windows.
// Every affected group is found before any is renamed, so swapping two labels
// can't merge their groups.
export function renameQuadrantGroups(oldQuadrants, newQuadrants) {
  return withGroupLock(async () => {
    const renames = [];
    for (const key of Object.keys(newQuadrants)) {
      const from = oldQuadrants[key].title;
      const to = newQuadrants[key].title;
      if (from === to) continue;
      for (const group of await chrome.tabGroups.query({ title: from })) {
        renames.push({ groupId: group.id, title: to });
      }
    }
    for (const { groupId, title } of renames) {
      await chrome.tabGroups.update(groupId, { title });
    }
  });
}

// Tabs listed under their quadrant; tabs in no quadrant (ungrouped, or in the
// user's own groups) are listed under "inbox". Tabs that can't be filed aren't
// listed, even if they sit in a quadrant's group. Covers every window unless a
// windowId is given.
export async function listTabsByQuadrant(windowId) {
  const query = windowId === undefined ? {} : { windowId };
  const quadrants = await loadQuadrants();
  const groups = await chrome.tabGroups.query(query);
  const quadrantByGroupId = new Map(groups.map((group) => [group.id, quadrantKeyForTitle(quadrants, group.title)]));
  const lists = Object.fromEntries([...Object.keys(quadrants), "inbox"].map((key) => [key, []]));
  for (const tab of (await chrome.tabs.query(query)).filter(canFileTab)) {
    lists[quadrantByGroupId.get(tab.groupId) ?? "inbox"].push(tab);
  }
  return lists;
}

// Number of tabs in each quadrant of the window, keyed by quadrant.
export async function countTabsByQuadrant(windowId) {
  const { inbox, ...lists } = await listTabsByQuadrant(windowId);
  return Object.fromEntries(Object.entries(lists).map(([key, tabs]) => [key, tabs.length]));
}
