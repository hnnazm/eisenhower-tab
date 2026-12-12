import { QUADRANTS, applyLabels, loadQuadrants } from "./config.js";
import { removeTabFromQuadrant, renameQuadrantGroups, toggleTabQuadrant } from "./quadrants.js";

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

function menuItems(quadrants) {
  return [
    { id: MENU_ROOT_ID, title: "Categorize this tab" },
    ...Object.values(quadrants).map((quadrant) => ({
      id: quadrantActionId(quadrant.key),
      parentId: MENU_ROOT_ID,
      title: `${quadrant.title} — ${quadrant.subtitle}`
    })),
    { id: "quadrant-separator", parentId: MENU_ROOT_ID, type: "separator" },
    { id: REMOVE_ACTION_ID, parentId: MENU_ROOT_ID, title: "Remove from quadrant" }
  ];
}

async function lastFocusedActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

// Menu items outlive updates and reloads, so clear them before recreating.
function removeAllMenuItems() {
  return new Promise((resolve) => chrome.contextMenus.removeAll(resolve));
}

async function rebuildMenu() {
  const quadrants = await loadQuadrants();
  await removeAllMenuItems();
  for (const item of menuItems(quadrants)) {
    chrome.contextMenus.create({ ...item, contexts: ["page", "action"] });
  }
}

async function perform(actionId, tab) {
  const action = ACTIONS[actionId];
  if (!action) return;
  const target = tab ?? (await lastFocusedActiveTab());
  await action(target.id);
}

// Group and menu changes take several async calls; running two at once can
// create the same quadrant group or menu item twice, so they run one at a time.
// Chrome rejects changes it can't make right now (e.g. while a tab is being
// dragged); those are logged so one failure doesn't stop the work queued after it.
let queue = Promise.resolve();
function enqueue(work) {
  queue = queue.then(work).catch((error) => console.warn("Eisenhower Tab Matrix:", error));
  return queue;
}

chrome.commands.onCommand.addListener((command, tab) => enqueue(() => perform(command, tab)));

chrome.runtime.onInstalled.addListener(() => enqueue(rebuildMenu));

chrome.contextMenus.onClicked.addListener((info, tab) => enqueue(() => perform(info.menuItemId, tab)));

// Labels can change on this device or arrive by sync from another; either way,
// existing groups and the menu follow the new labels.
chrome.storage.onChanged.addListener((changes) => {
  if (!changes.labels) return;
  const { oldValue, newValue } = changes.labels;
  return enqueue(async () => {
    await renameQuadrantGroups(applyLabels(oldValue), applyLabels(newValue));
    await rebuildMenu();
  });
});
