// Eisenhower Matrix quadrants, backed by native tab groups. The groups are the
// only state: a tab's quadrant is whichever quadrant its group's title matches.
export const QUADRANTS = {
  do: { key: "do", title: "🔥 Do Now", subtitle: "Urgent & Important", color: "red" },
  schedule: { key: "schedule", title: "📅 Schedule", subtitle: "Important, Not Urgent", color: "blue" },
  delegate: { key: "delegate", title: "👥 Delegate", subtitle: "Urgent, Not Important", color: "yellow" },
  eliminate: { key: "eliminate", title: "🗑️ Eliminate", subtitle: "Not Urgent, Not Important", color: "grey" }
};

function quadrantKeyForTitle(title) {
  return Object.keys(QUADRANTS).find((key) => QUADRANTS[key].title === title) ?? null;
}

export async function getTabQuadrant(tab) {
  if (tab.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return null;
  const group = await chrome.tabGroups.get(tab.groupId);
  return quadrantKeyForTitle(group.title);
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
  const tab = await chrome.tabs.get(tabId);
  if ((await getTabQuadrant(tab)) === quadrantKey) {
    await chrome.tabs.ungroup(tab.id);
    return "removed";
  }
  await addTabToQuadrant(tab, QUADRANTS[quadrantKey]);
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
  const counts = Object.fromEntries(Object.keys(QUADRANTS).map((key) => [key, 0]));
  const groups = await chrome.tabGroups.query({ windowId });
  const quadrantByGroupId = new Map(groups.map((group) => [group.id, quadrantKeyForTitle(group.title)]));
  for (const tab of await chrome.tabs.query({ windowId })) {
    const quadrantKey = quadrantByGroupId.get(tab.groupId);
    if (quadrantKey) counts[quadrantKey] += 1;
  }
  return counts;
}
