import { QUADRANTS, REMOVE_ACTION_ID, loadQuadrants, quadrantActionId } from "../config.js";
import {
  countTabsByQuadrant,
  getTabQuadrant,
  removeTabFromQuadrant,
  toggleTabQuadrant
} from "../quadrants.js";
import { focusTab } from "../tabs.js";

const titleElement = document.getElementById("current-tab-title");
const statusElement = document.getElementById("status");
const removeButton = document.getElementById("remove");

function span(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

const quadrantButtons = Object.values(QUADRANTS).map((quadrant, index) => {
  const button = document.createElement("button");
  button.className = "quadrant";
  button.dataset.key = quadrant.key;
  button.setAttribute("aria-keyshortcuts", String(index + 1));
  button.append(
    span("key-tab", String(index + 1)),
    span("label", ""),
    span("sub", quadrant.subtitle),
    span("count", "0"),
    span("shortcut", "")
  );
  document.getElementById("grid").append(button);
  return button;
});

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// Redraws everything from the tab groups, which are the only state. The DOM
// is only touched once all reads are done.
async function render() {
  const quadrants = await loadQuadrants();
  const shortcutOf = new Map((await chrome.commands.getAll()).map((command) => [command.name, command.shortcut]));
  const tab = await currentTab();
  const counts = await countTabsByQuadrant(tab.windowId);
  const currentKey = await getTabQuadrant(tab);
  for (const button of quadrantButtons) {
    const isCurrent = button.dataset.key === currentKey;
    button.querySelector(".label").textContent = quadrants[button.dataset.key].title;
    button.querySelector(".count").textContent = String(counts[button.dataset.key]);
    button.querySelector(".shortcut").textContent = shortcutOf.get(quadrantActionId(button.dataset.key)) ?? "";
    button.classList.toggle("current", isCurrent);
    button.setAttribute("aria-pressed", String(isCurrent));
  }
  removeButton.disabled = currentKey === null;
  removeButton.querySelector(".shortcut").textContent = shortcutOf.get(REMOVE_ACTION_ID) ?? "";
  titleElement.textContent = tab.title || "Current tab";
}

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
}

// Runs a change to the current tab, then redraws and reports it. Chrome
// rejects changes it can't make right now (e.g. mid tab-drag); say so.
async function act(change) {
  try {
    const message = await change(await currentTab());
    await render();
    showStatus(message);
  } catch (error) {
    showStatus(error.message, { isError: true });
  }
}

for (const button of quadrantButtons) {
  const key = button.dataset.key;
  button.addEventListener("click", () =>
    act(async (tab) => {
      const result = await toggleTabQuadrant(tab.id, key);
      const { title } = (await loadQuadrants())[key];
      return result === "removed" ? `Removed from ${title}` : `Moved to ${title}`;
    })
  );
}

removeButton.addEventListener("click", () =>
  act(async (tab) => {
    const removedKey = await removeTabFromQuadrant(tab.id);
    return removedKey ? `Removed from ${(await loadQuadrants())[removedKey].title}` : "Not in a quadrant";
  })
);

// Switches to the dashboard if it is already open, so clicks don't pile up
// duplicate dashboards.
async function openDashboard() {
  const url = chrome.runtime.getURL("dashboard/dashboard.html");
  const existing = (await chrome.tabs.query({})).find((tab) => tab.url === url);
  if (existing) {
    await focusTab(existing);
  } else {
    await chrome.tabs.create({ url });
  }
}

document.getElementById("dashboard").addEventListener("click", openDashboard);

// While the popup is open, 1–4 choose a quadrant and 0 takes the tab out, as
// on the dashboard. Keys held with Ctrl, Alt or ⌘ belong to the browser.
const BUTTON_BY_DIGIT = Object.fromEntries([
  ...quadrantButtons.map((button, index) => [`Digit${index + 1}`, button]),
  ["Digit0", removeButton]
]);

document.addEventListener("keydown", (event) => {
  const button = BUTTON_BY_DIGIT[event.code];
  if (!button || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  button.click();
});

document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

render();
