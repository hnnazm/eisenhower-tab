import { QUADRANTS, loadQuadrants } from "../config.js";
import { listTabsByQuadrant } from "../quadrants.js";
import { focusTab } from "../tabs.js";

const INBOX = { key: "inbox", title: "Inbox", subtitle: "Not in a quadrant" };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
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

function tabRow(tab, windowNumber) {
  const row = element("li", "tab");
  row.dataset.tabId = String(tab.id);
  const title = element("button", "title", tab.title);
  title.type = "button";
  row.append(title, element("span", "host", hostOf(tab.url)));
  if (windowNumber) row.append(element("span", "window", `Window ${windowNumber}`));
  return row;
}

// The tabs shown by the last render, by id, for the row buttons to act on.
let shownTabs = new Map();

// Redraws every column from the tab groups. The page's own tab is left out.
async function render() {
  const quadrants = await loadQuadrants();
  const lists = await listTabsByQuadrant();
  const self = await chrome.tabs.getCurrent();
  const columns = { ...quadrants, [INBOX.key]: INBOX };
  const listed = Object.fromEntries(
    Object.entries(lists).map(([key, tabs]) => [key, tabs.filter((tab) => tab.id !== self?.id)])
  );
  const windowNumberOf = windowNumbers(Object.values(listed).flat());
  shownTabs = new Map(Object.values(listed).flat().map((tab) => [tab.id, tab]));
  for (const [key, section] of sections) {
    const tabs = listed[key];
    section.querySelector(".label").textContent = columns[key].title;
    section.querySelector(".sub").textContent = columns[key].subtitle;
    section.querySelector(".count").textContent = String(tabs.length);
    section.querySelector(".tabs").replaceChildren(...tabs.map((tab) => tabRow(tab, windowNumberOf.get(tab.windowId))));
  }
}

document.getElementById("board").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  const tab = shownTabs.get(Number(button?.closest("li.tab")?.dataset.tabId));
  if (!tab) return;
  if (button.classList.contains("title")) focusTab(tab);
});

render();
