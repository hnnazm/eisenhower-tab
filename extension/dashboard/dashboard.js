import { QUADRANTS, loadQuadrants } from "../config.js";
import { listTabsByQuadrant, toggleTabQuadrant } from "../quadrants.js";
import { focusTab } from "../tabs.js";

const INBOX = { key: "inbox", title: "Inbox", subtitle: "Not in a quadrant" };

const statusElement = document.getElementById("status");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, id) {
  const node = element("button", className, text);
  node.type = "button";
  if (id) node.id = id;
  return node;
}

const sections = new Map(
  [...Object.keys(QUADRANTS), INBOX.key].map((key) => {
    const section = element("section", "column");
    section.dataset.key = key;
    const header = element("header");
    header.append(element("h2", "label"), element("span", "sub"), element("span", "count"));
    section.append(header, element("ul", "tabs"));
    document.getElementById("board").append(section);
    return [key, section];
  })
);

// "Close all" for Eliminate asks inside the page before closing anything.
function closeAllControls() {
  const confirmation = element("span", "confirm");
  confirmation.id = "confirm-close";
  confirmation.hidden = true;
  confirmation.append(
    element("span", "question"),
    button("danger", "Close", "confirm-close-yes"),
    button("", "Cancel", "confirm-close-no")
  );
  const controls = element("span", "bulk");
  controls.append(button("", "Close all", "close-eliminate"), confirmation);
  return controls;
}

sections.get("eliminate").querySelector("header").append(closeAllControls());
const closeAllButton = document.getElementById("close-eliminate");
const confirmation = document.getElementById("confirm-close");

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

// Windows are numbered 1, 2, … in a stable order; with a single window there
// is nothing to tell apart, so rows carry no window badge.
function windowNumbers(tabs) {
  const windowIds = [...new Set(tabs.map((tab) => tab.windowId))].sort((a, b) => a - b);
  return windowIds.length > 1 ? new Map(windowIds.map((id, index) => [id, index + 1])) : new Map();
}

// One numbered chip per quadrant, matching the Alt+Shift+1..4 defaults. The
// tab's current quadrant is pressed; clicking it takes the tab out.
function quadrantChips(quadrants, currentKey) {
  const chips = element("span", "chips");
  Object.values(quadrants).forEach((quadrant, index) => {
    const isCurrent = quadrant.key === currentKey;
    const chip = button("chip", String(index + 1));
    chip.dataset.quadrant = quadrant.key;
    chip.title = `${isCurrent ? "Remove from" : "Move to"} ${quadrant.title}`;
    chip.setAttribute("aria-pressed", String(isCurrent));
    chips.append(chip);
  });
  return chips;
}

function tabRow(tab, quadrants, currentKey, windowNumber) {
  const row = element("li", "tab");
  row.dataset.tabId = String(tab.id);
  row.append(button("title", tab.title), element("span", "host", hostOf(tab.url)));
  if (windowNumber) row.append(element("span", "window", `Window ${windowNumber}`));
  const close = button("close", "×");
  close.title = "Close tab";
  close.setAttribute("aria-label", "Close tab");
  row.append(quadrantChips(quadrants, currentKey), close);
  return row;
}

// Every tab by quadrant, except the tab this page is shown in.
async function listOtherTabs() {
  const self = await chrome.tabs.getCurrent();
  const lists = await listTabsByQuadrant();
  return Object.fromEntries(
    Object.entries(lists).map(([key, tabs]) => [key, tabs.filter((tab) => tab.id !== self?.id)])
  );
}

// The tabs shown by the last render, by id, for the row buttons to act on.
let shownTabs = new Map();
let shownEliminateCount = 0;

// Redraws every column from the tab groups.
async function render() {
  const quadrants = await loadQuadrants();
  const listed = await listOtherTabs();
  const columns = { ...quadrants, [INBOX.key]: INBOX };
  const windowNumberOf = windowNumbers(Object.values(listed).flat());
  shownTabs = new Map(Object.values(listed).flat().map((tab) => [tab.id, tab]));
  shownEliminateCount = listed.eliminate.length;
  closeAllButton.disabled = shownEliminateCount === 0;
  for (const [key, section] of sections) {
    const tabs = listed[key];
    section.querySelector(".label").textContent = columns[key].title;
    section.querySelector(".sub").textContent = columns[key].subtitle;
    section.querySelector(".count").textContent = String(tabs.length);
    section
      .querySelector(".tabs")
      .replaceChildren(...tabs.map((tab) => tabRow(tab, quadrants, key, windowNumberOf.get(tab.windowId))));
  }
}

// Renders run one at a time, so a slow one can't overwrite a newer one; a
// burst of changes during a render queues a single render after it. A failed
// render is reported by whoever awaited it and doesn't stop the next one.
let renderQueued = false;
let rendering = Promise.resolve();

function scheduleRender() {
  if (!renderQueued) {
    renderQueued = true;
    rendering = rendering
      .catch(() => {})
      .then(() => {
        renderQueued = false;
        return render();
      });
  }
  return rendering;
}

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
}

// Redraws, reporting a failure in the status line.
function refresh() {
  scheduleRender().catch((error) => showStatus(error.message, { isError: true }));
}

// Runs a change, then redraws and reports it. Chrome rejects changes it can't
// make right now (e.g. mid tab-drag); say so.
async function act(change) {
  try {
    const message = await change();
    await scheduleRender();
    showStatus(message);
  } catch (error) {
    showStatus(error.message, { isError: true });
  }
}

document.getElementById("board").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  const tab = shownTabs.get(Number(button?.closest("li.tab")?.dataset.tabId));
  if (!tab) return;
  if (button.classList.contains("title")) focusTab(tab);
  if (button.classList.contains("chip")) {
    const key = button.dataset.quadrant;
    act(async () => {
      const result = await toggleTabQuadrant(tab.id, key);
      const { title } = (await loadQuadrants())[key];
      return result === "removed" ? `Removed from ${title}` : `Moved to ${title}`;
    });
  }
  if (button.classList.contains("close")) {
    act(async () => {
      await chrome.tabs.remove(tab.id);
      return `Closed “${tab.title}”`;
    });
  }
});

function showConfirmation(visible) {
  confirmation.hidden = !visible;
  closeAllButton.hidden = visible;
}

function tabCount(count) {
  return `${count} ${count === 1 ? "tab" : "tabs"}`;
}

closeAllButton.addEventListener("click", () => {
  confirmation.querySelector(".question").textContent = `Close ${tabCount(shownEliminateCount)}?`;
  showConfirmation(true);
});

document.getElementById("confirm-close-no").addEventListener("click", () => showConfirmation(false));

// Closes what is in Eliminate now: tabs the last render showed may since have
// closed, and Chrome rejects the whole call for a missing tab.
document.getElementById("confirm-close-yes").addEventListener("click", () =>
  act(async () => {
    showConfirmation(false);
    const { eliminate } = await listOtherTabs();
    const tabIds = eliminate.map((tab) => tab.id);
    await chrome.tabs.remove(tabIds);
    return `Closed ${tabCount(tabIds.length)}`;
  })
);

// Redraws whenever tabs, groups or labels change, wherever the change came
// from: this page, another window, a shortcut, or sync.
for (const event of [
  chrome.tabs.onCreated,
  chrome.tabs.onRemoved,
  chrome.tabs.onUpdated,
  chrome.tabs.onAttached,
  chrome.tabGroups.onUpdated,
  chrome.storage.onChanged
]) {
  event.addListener(refresh);
}

refresh();
