import { QUADRANTS, removeTabFromQuadrant, toggleTabQuadrant } from "./quadrants.js";

// Action ids double as the manifest's command names.
const ACTIONS = {
  ...Object.fromEntries(
    Object.keys(QUADRANTS).map((key) => [`quadrant-${key}`, (tabId) => toggleTabQuadrant(tabId, key)])
  ),
  "quadrant-remove": (tabId) => removeTabFromQuadrant(tabId)
};

async function lastFocusedActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  const action = ACTIONS[command];
  if (!action) return;
  const target = tab ?? (await lastFocusedActiveTab());
  await action(target.id);
});
