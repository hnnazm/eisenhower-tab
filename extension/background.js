import { QUADRANTS, removeTabFromQuadrant, toggleTabQuadrant } from "./quadrants.js";

// Action ids double as the manifest's command names and the menu item ids.
const quadrantActionId = (key) => `quadrant-${key}`;
const REMOVE_ACTION_ID = "quadrant-remove";

const ACTIONS = {
  ...Object.fromEntries(
    Object.keys(QUADRANTS).map((key) => [quadrantActionId(key), (tabId) => toggleTabQuadrant(tabId, key)])
  ),
  [REMOVE_ACTION_ID]: (tabId) => removeTabFromQuadrant(tabId)
};

const MENU_ROOT_ID = "quadrant-root";
const MENU_ITEMS = [
  { id: MENU_ROOT_ID, title: "Categorize this tab" },
  ...Object.values(QUADRANTS).map((quadrant) => ({
    id: quadrantActionId(quadrant.key),
    parentId: MENU_ROOT_ID,
    title: `${quadrant.title} — ${quadrant.subtitle}`
  })),
  { id: "quadrant-separator", parentId: MENU_ROOT_ID, type: "separator" },
  { id: REMOVE_ACTION_ID, parentId: MENU_ROOT_ID, title: "Remove from quadrant" }
];

async function lastFocusedActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

// Menu items outlive updates and reloads, so clear them before recreating.
function removeAllMenuItems() {
  return new Promise((resolve) => chrome.contextMenus.removeAll(resolve));
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  const action = ACTIONS[command];
  if (!action) return;
  const target = tab ?? (await lastFocusedActiveTab());
  await action(target.id);
});

chrome.runtime.onInstalled.addListener(async () => {
  await removeAllMenuItems();
  for (const item of MENU_ITEMS) {
    chrome.contextMenus.create({ ...item, contexts: ["page", "action"] });
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const action = ACTIONS[info.menuItemId];
  if (action) await action(tab.id);
});
