// Eisenhower Matrix quadrants, backed by native tab groups. The groups are the
// only state: a tab's quadrant is whichever quadrant's label its group's title
// matches.
import { loadQuadrants } from "./config.js";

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

// Moves the tab into the quadrant, or takes it out if it is already there.
export async function toggleTabQuadrant(tabId, quadrantKey) {
  const quadrants = await loadQuadrants();
  const tab = await chrome.tabs.get(tabId);
  if ((await quadrantOfTab(quadrants, tab)) === quadrantKey) {
    await chrome.tabs.ungroup(tab.id);
    return "removed";
  }
  await addTabToQuadrant(tab, quadrants[quadrantKey]);
  return "added";
}

// Takes the tab out of its quadrant. Groups that aren't quadrants are left
// alone. Returns the quadrant the tab left, or null.
export async function removeTabFromQuadrant(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const quadrantKey = await getTabQuadrant(tab);
  if (quadrantKey) await chrome.tabs.ungroup(tab.id);
  return quadrantKey;
}

// Number of tabs in each quadrant of the window, keyed by quadrant. Tabs in
// groups that aren't quadrants are not counted.
export async function countTabsByQuadrant(windowId) {
  const quadrants = await loadQuadrants();
  const counts = Object.fromEntries(Object.keys(quadrants).map((key) => [key, 0]));
  const groups = await chrome.tabGroups.query({ windowId });
  const quadrantByGroupId = new Map(groups.map((group) => [group.id, quadrantKeyForTitle(quadrants, group.title)]));
  for (const tab of await chrome.tabs.query({ windowId })) {
    const quadrantKey = quadrantByGroupId.get(tab.groupId);
    if (quadrantKey) counts[quadrantKey] += 1;
  }
  return counts;
}

// Renames the groups of every quadrant whose label changed, in all windows.
// Every affected group is found before any is renamed, so swapping two labels
// can't merge their groups.
export async function renameQuadrantGroups(oldQuadrants, newQuadrants) {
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
}
