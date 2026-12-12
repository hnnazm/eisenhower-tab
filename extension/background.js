import { QUADRANTS } from "./config.js";
import { removeTabFromQuadrant, toggleTabQuadrant } from "./quadrants.js";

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

async function perform(actionId, tab) {
  const action = ACTIONS[actionId];
  if (!action) return;
  const target = tab ?? (await lastFocusedActiveTab());
  await action(target.id);
}

// Group changes take several async calls; running two at once can create the
// same quadrant group twice, so they run one at a time. Chrome rejects changes
// it can't make right now (e.g. while a tab is being dragged); those are
// logged so one failure doesn't stop the actions queued after it.
let queue = Promise.resolve();
function enqueue(work) {
  queue = queue.then(work).catch((error) => console.warn("Eisenhower Tab Matrix:", error));
  return queue;
}

chrome.commands.onCommand.addListener((command, tab) => enqueue(() => perform(command, tab)));

chrome.runtime.onInstalled.addListener(async () => {
  await removeAllMenuItems();
  for (const item of MENU_ITEMS) {
    chrome.contextMenus.create({ ...item, contexts: ["page", "action"] });
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => enqueue(() => perform(info.menuItemId, tab)));
