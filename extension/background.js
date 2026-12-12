import { toggleTabQuadrant } from "./quadrants.js";

const COMMAND_QUADRANTS = {
  "quadrant-do": "do",
  "quadrant-schedule": "schedule",
  "quadrant-delegate": "delegate",
  "quadrant-eliminate": "eliminate"
};

chrome.commands.onCommand.addListener(async (command, tab) => {
  const quadrantKey = COMMAND_QUADRANTS[command];
  if (!quadrantKey) return;
  const target = tab ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  await toggleTabQuadrant(target.id, quadrantKey);
});
