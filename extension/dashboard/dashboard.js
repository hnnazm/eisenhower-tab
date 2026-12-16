import { QUADRANTS, loadQuadrants } from "../config.js";
import { listTabsByQuadrant, removeTabFromQuadrant, toggleTabQuadrant } from "../quadrants.js";
import { DEFAULT_JUMP_KEYS, jumpLabels, loadJumpKeys } from "../jump-keys.js";
import { matchSearch } from "../search.js";
import { focusTab } from "../tabs.js";

const INBOX = { key: "inbox", title: "Inbox", subtitle: "Not in a quadrant" };
const QUADRANT_KEYS = Object.keys(QUADRANTS);

// ---- DOM helpers --------------------------------------------------------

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

function kbd(text) {
  return element("kbd", "", text);
}

const ICON_PATHS = {
  close: ["M6 6l12 12", "M18 6L6 18"],
  expand: ["M14 4h6v6", "M10 20H4v-6", "M20 4l-6 6", "M4 20l6-6"],
  collapse: ["M4 14h6v6", "M20 10h-6V4", "M14 10l6-6", "M10 14l-6 6"]
};

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

// ---- Page structure -----------------------------------------------------

const board = document.getElementById("board");
const statusElement = document.getElementById("status");
const inboxToggle = document.getElementById("inbox-toggle");
const keyHelp = document.getElementById("key-help");
const keyHelpToggle = document.getElementById("key-help-toggle");

// Each section opens with a band in its group colour. A quadrant's band rises
// into a tab carrying its shortcut key, and holds a button that opens the
// quadrant to the full page and back.
function section(key) {
  const node = element("section", "quadrant");
  node.dataset.key = key;
  const band = element("header", "band");
  band.append(element("h2", "label"), element("span", "sub"), element("span", "count"));
  const index = QUADRANT_KEYS.indexOf(key);
  if (index >= 0) {
    band.prepend(element("span", "key-tab", String(index + 1)));
    const expand = button("expand");
    expand.setAttribute("aria-expanded", "false");
    expand.setAttribute("aria-keyshortcuts", `Shift+${index + 1}`);
    expand.append(icon("expand"), kbd(`⇧${index + 1}`));
    expand.addEventListener("click", () => expandQuadrant(expand.getAttribute("aria-expanded") === "true" ? null : key));
    band.append(expand);
  }
  node.append(band, element("ul", "tabs"), element("p", "empty"));
  board.append(node);
  return node;
}

const sections = new Map([...QUADRANT_KEYS, INBOX.key].map((key) => [key, section(key)]));

// The Inbox stays out of the way until asked for, with I or its toggle.
const inboxSection = sections.get(INBOX.key);
inboxSection.id = "inbox";
inboxSection.hidden = true;

// Shown in Do Now when nothing is urgent or scheduled, so a new tab still says
// what to do next.
const noFocus = element("p", "no-focus");
noFocus.id = "no-focus";
sections.get("do").append(noFocus);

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

sections.get("eliminate").querySelector(".band").append(closeAllControls());
const closeAllButton = document.getElementById("close-eliminate");
const confirmation = document.getElementById("confirm-close");

// ---- Rendering ----------------------------------------------------------

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

// "1 tab", "2 tabs"; with a word to qualify them, "2 matching tabs".
function tabCount(count, qualifier) {
  return `${count} ${qualifier ? `${qualifier} ` : ""}${count === 1 ? "tab" : "tabs"}`;
}

// Windows are numbered 1, 2, … in a stable order; with a single window there
// is nothing to tell apart, so rows carry no window badge.
function windowNumbers(tabs) {
  const windowIds = [...new Set(tabs.map((tab) => tab.windowId))].sort((a, b) => a - b);
  return windowIds.length > 1 ? new Map(windowIds.map((id, index) => [id, index + 1])) : new Map();
}

// One numbered chip per quadrant, matching the 1–4 keys. The tab's current
// quadrant is pressed; clicking it takes the tab out.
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

// The page's icon from Chrome's own favicon cache, so nothing is fetched from
// the site. An icon that can't load keeps its space, so titles stay in line.
function favicon(pageUrl) {
  const image = document.createElement("img");
  image.className = "favicon";
  image.alt = "";
  image.addEventListener("error", () => image.classList.add("missing"));
  const source = new URL(chrome.runtime.getURL("_favicon/"));
  source.searchParams.set("pageUrl", pageUrl);
  source.searchParams.set("size", "32");
  image.src = source.href;
  return image;
}

function tabRow(tab, quadrants, currentKey, { windowNumber, isFocus }) {
  const row = element("li", "tab");
  row.dataset.tabId = String(tab.id);
  row.append(favicon(tab.url ?? tab.pendingUrl ?? ""));
  if (isFocus) {
    row.classList.add("focus");
    row.append(element("span", "focus-mark", "Focus"));
  }
  row.append(button("title", tab.title), element("span", "host", hostOf(tab.url)));
  if (windowNumber) row.append(element("span", "window", `Window ${windowNumber}`));
  const close = button("close");
  close.title = "Close tab";
  close.setAttribute("aria-label", "Close tab");
  close.append(icon("close"));
  // On the cursor's row, ↵ shows which key opens the tab.
  const enter = kbd("↵");
  enter.className = "enter-hint";
  enter.setAttribute("aria-hidden", "true");
  const actions = element("span", "actions");
  actions.append(enter, quadrantChips(quadrants, currentKey), close);
  row.append(actions);
  return row;
}

// What the last render found: the tabs waiting in the Inbox, the tabs filed in
// quadrants and whether one is in focus, for the messages shown when there is
// nothing else to show.
let unsortedCount = 0;
let filedCount = 0;
let hasFocusTab = false;

// What a section says when it shows no rows. During a search, that nothing
// matches. Otherwise the Inbox has nothing to sort, and a quadrant names the
// key that files a tab there, unless no tab is on screen to press it on; Do
// Now leaves the space to the no-focus message when there is nothing to focus
// on.
function showEmptyHints() {
  const noTabInSight = filedCount === 0 && inboxSection.hidden;
  for (const [key, node] of sections) {
    const hint = node.querySelector(".empty");
    const index = QUADRANT_KEYS.indexOf(key);
    hint.hidden = Boolean(node.querySelector("li.tab:not([hidden])")) || (key === "do" && !hasFocusTab && !isSearching());
    if (isSearching()) hint.textContent = "No matches.";
    else if (index < 0) hint.textContent = "Nothing to sort.";
    else if (noTabInSight) hint.textContent = "Nothing here yet.";
    else hint.replaceChildren("Nothing here. Press ", kbd(String(index + 1)), " on a tab to file it here.");
  }
}

// Says what to do when nothing is in focus, naming the Inbox's key while the
// Inbox is out of sight. A search takes its place.
function showNoFocusMessage() {
  noFocus.hidden = hasFocusTab || isSearching();
  if (unsortedCount === 0) {
    noFocus.textContent = "Nothing to focus on, and nothing left to sort.";
    return;
  }
  const sort = `Nothing to focus on yet. Sort the ${tabCount(unsortedCount)} in your Inbox`;
  if (inboxSection.hidden) noFocus.replaceChildren(`${sort}: press `, kbd("I"), " to open it.");
  else noFocus.textContent = `${sort}.`;
}

// The tabs shown by the last render, by id, for the row buttons to act on.
let shownTabs = new Map();
let shownEliminateCount = 0;
// The keys F labels rows with, as last read from settings.
let jumpKeys = DEFAULT_JUMP_KEYS;
// The tab last under the keyboard cursor and its position, kept across redraws.
let cursorTabId;
let cursorIndex;

// Redraws every section from the tab groups. The focus tab is the first in Do
// Now, else the first in Schedule.
async function render() {
  const quadrants = await loadQuadrants();
  jumpKeys = await loadJumpKeys();
  const listed = await listTabsByQuadrant();
  const columns = { ...quadrants, [INBOX.key]: INBOX };
  const focus = listed.do[0] ?? listed.schedule[0];
  const windowNumberOf = windowNumbers(Object.values(listed).flat());
  shownTabs = new Map(Object.values(listed).flat().map((tab) => [tab.id, tab]));
  for (const [key, node] of sections) {
    const tabs = listed[key];
    node.querySelector(".label").textContent = columns[key].title;
    node.querySelector(".sub").textContent = columns[key].subtitle;
    node.querySelector(".expand")?.setAttribute("aria-label", `Expand ${columns[key].title}`);
    node.querySelector(".tabs").replaceChildren(
      ...tabs.map((tab) =>
        tabRow(tab, quadrants, key, { windowNumber: windowNumberOf.get(tab.windowId), isFocus: tab === focus })
      )
    );
  }
  inboxToggle.textContent = `Inbox · ${listed.inbox.length} to sort`;
  unsortedCount = listed.inbox.length;
  filedCount = QUADRANT_KEYS.reduce((sum, key) => sum + listed[key].length, 0);
  hasFocusTab = Boolean(focus);
  applySearch();
  restoreCursor();
  drawJumpLabels();
}

function rowOf(tabId) {
  return board.querySelector(`li.tab[data-tab-id="${tabId}"]`);
}

// Redrawing replaces the rows, which drops keyboard focus. Put the cursor back
// on its tab; when that tab is hidden, on the first row shown; when it's gone,
// on the row now in its place; and before the cursor has moved at all, on the
// focus tab.
function restoreCursor() {
  if (document.activeElement && document.activeElement !== document.body) return;
  const rows = visibleRows();
  const cursorRow = rowOf(cursorTabId);
  let row;
  if (cursorRow) row = rows.includes(cursorRow) ? cursorRow : rows[0];
  else if (cursorIndex === undefined) row = rows.find((shown) => shown.classList.contains("focus"));
  else row = rows[Math.min(cursorIndex, rows.length - 1)];
  row?.querySelector(".title").focus();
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

// ---- Actions ------------------------------------------------------------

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

// Files the tab in the quadrant, or takes it out when it is already there.
function fileTab(tab, key) {
  act(async () => {
    const result = await toggleTabQuadrant(tab.id, key);
    const { title } = (await loadQuadrants())[key];
    return result === "removed" ? `Removed from ${title}` : `Moved to ${title}`;
  });
}

function unfileTab(tab) {
  act(async () => {
    const key = await removeTabFromQuadrant(tab.id);
    return key ? `Removed from ${(await loadQuadrants())[key].title}` : "Already in the Inbox";
  });
}

// Switches to the tab, then closes this page: the dashboard is done once the
// user has picked where to go. A switch Chrome refuses leaves it open to say why.
async function openTab(tab) {
  try {
    await focusTab(tab);
    const self = await chrome.tabs.getCurrent();
    if (self) await chrome.tabs.remove(self.id);
  } catch (error) {
    showStatus(error.message, { isError: true });
  }
}

function closeTab(tab) {
  act(async () => {
    await chrome.tabs.remove(tab.id);
    return `Closed “${tab.title}”`;
  });
}

// A click on a row opens its tab, except on the row's own action buttons.
board.addEventListener("click", (event) => {
  const tab = shownTabs.get(Number(event.target.closest("li.tab")?.dataset.tabId));
  if (!tab) return;
  const target = event.target.closest("button");
  if (target?.classList.contains("chip")) fileTab(tab, target.dataset.quadrant);
  else if (target?.classList.contains("close")) closeTab(tab);
  else openTab(tab);
});

function showConfirmation(visible) {
  confirmation.hidden = !visible;
  closeAllButton.hidden = visible;
}

closeAllButton.addEventListener("click", () => {
  const tabs = tabCount(shownEliminateCount, isSearching() ? "matching" : undefined);
  confirmation.querySelector(".question").textContent = `Close ${tabs}?`;
  showConfirmation(true);
});

document.getElementById("confirm-close-no").addEventListener("click", () => showConfirmation(false));

// Closes what is in Eliminate now and matches the search: tabs the last render
// showed may since have closed, and Chrome rejects the whole call for a
// missing tab.
document.getElementById("confirm-close-yes").addEventListener("click", () =>
  act(async () => {
    showConfirmation(false);
    const { eliminate } = await listTabsByQuadrant();
    const tabIds = eliminate.filter(isShownBySearch).map((tab) => tab.id);
    await chrome.tabs.remove(tabIds);
    return `Closed ${tabCount(tabIds.length)}`;
  })
);

// ---- Layout: expand, Inbox, key list ------------------------------------

// Animates a layout change where the browser can, unless the user asked for
// less motion.
function changeLayout(update) {
  const reduceMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (document.startViewTransition && !reduceMotion) document.startViewTransition(update);
  else update();
}

// One quadrant can fill the page while the others step aside; the cursor
// moves into it unless it is there already. Null restores the matrix.
function expandQuadrant(key) {
  changeLayout(() => {
    if (key) board.dataset.expanded = key;
    else delete board.dataset.expanded;
    for (const quadrantKey of QUADRANT_KEYS) {
      const node = sections.get(quadrantKey);
      const isExpanded = quadrantKey === key;
      node.hidden = Boolean(key) && !isExpanded;
      const expand = node.querySelector("button.expand");
      expand.setAttribute("aria-expanded", String(isExpanded));
      expand.querySelector(".icon").replaceWith(icon(isExpanded ? "collapse" : "expand"));
    }
    const expanded = key && sections.get(key);
    if (expanded && !expanded.contains(document.activeElement)) {
      expanded.querySelector("li.tab .title")?.focus();
    }
  });
}

function showInbox(visible) {
  inboxSection.hidden = !visible;
  board.classList.toggle("with-inbox", visible);
  inboxToggle.setAttribute("aria-expanded", String(visible));
  showNoFocusMessage();
  showEmptyHints();
}

function toggleInbox() {
  inboxOpenedBySearch = false;
  changeLayout(() => {
    showInbox(inboxSection.hidden);
    // With nothing under the cursor, opening the Inbox puts it on the first
    // tab to sort that the search shows, so 1–4 work straight away.
    if (!inboxSection.hidden && !document.activeElement?.closest("li.tab")) {
      inboxSection.querySelector("li.tab:not([hidden]) .title")?.focus();
    }
  });
}

inboxToggle.addEventListener("click", toggleInbox);

function showKeyHelp(visible) {
  keyHelp.hidden = !visible;
  keyHelpToggle.setAttribute("aria-expanded", String(visible));
}

keyHelpToggle.addEventListener("click", () => showKeyHelp(keyHelp.hidden));

// ---- Search ----------------------------------------------------------------

const legend = document.querySelector(".legend");
const searchLine = document.getElementById("search");
const searchField = document.getElementById("search-field");
const searchCount = document.getElementById("search-count");
const searchMarker = document.getElementById("search-marker");
// A search covers the Inbox too, so it opens the Inbox while it lasts, unless
// the user toggles it in the meantime.
let inboxOpenedBySearch = false;

// While searching, the search line takes the legend's place in the key bar,
// like Vim's / prompt.
function showSearchLine(visible) {
  searchLine.hidden = !visible;
  legend.hidden = visible;
  keyHelpToggle.hidden = visible;
  statusElement.hidden = visible;
}

function openSearch() {
  if (inboxSection.hidden) {
    inboxOpenedBySearch = true;
    changeLayout(() => showInbox(true));
  }
  showSearchLine(true);
  applySearch();
  searchField.focus();
}

function isSearching() {
  return searchField.value.trim() !== "";
}

// "3 matches", "1 match" or "No matches".
function matchCount(matches) {
  if (matches === 0) return "No matches";
  return `${matches} ${matches === 1 ? "match" : "matches"}`;
}

// Where the search matches what the tab's row shows, its title and host, or
// null when it doesn't.
function searchMatch(tab) {
  return matchSearch(searchField.value, { title: tab.title, host: hostOf(tab.url) });
}

function isShownBySearch(tab) {
  return searchMatch(tab) !== null;
}

// Shows the text with the matched stretches marked, built from text nodes so
// a title is never read as markup.
function showMarked(target, text, stretches) {
  const parts = [];
  let at = 0;
  for (const [start, end] of stretches) {
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    parts.push(text.slice(at, start), mark);
    at = end;
  }
  parts.push(text.slice(at));
  target.replaceChildren(...parts.filter((part) => part !== ""));
}

// Hides the rows whose tabs don't match the search and marks the matched
// letters in the rest, counts the rows left in each section and says when none
// are. Once typing is done, a marker beside the status line shows the search
// and its matches.
function applySearch() {
  let matches = 0;
  for (const [key, node] of sections) {
    let sectionMatches = 0;
    for (const row of node.querySelectorAll("li.tab")) {
      const tab = shownTabs.get(Number(row.dataset.tabId));
      const match = searchMatch(tab);
      row.hidden = !match;
      if (!match) continue;
      showMarked(row.querySelector(".title"), tab.title, match.title);
      showMarked(row.querySelector(".host"), hostOf(tab.url), match.host);
      sectionMatches += 1;
    }
    node.querySelector(".count").textContent = String(sectionMatches);
    if (key === "eliminate") shownEliminateCount = sectionMatches;
    matches += sectionMatches;
  }
  closeAllButton.disabled = shownEliminateCount === 0;
  showEmptyHints();
  showNoFocusMessage();
  searchCount.textContent = isSearching() ? matchCount(matches) : "";
  const search = searchField.value.trim();
  searchMarker.textContent = `/${search} · ${matches}`;
  searchMarker.hidden = !searchLine.hidden || search === "";
}

searchField.addEventListener("input", applySearch);

// Enter: the legend comes back with the search still applied, and the cursor
// goes to the first match. With nothing typed it just closes the line; with
// nothing matching it does nothing.
function finishTyping() {
  if (searchField.value.trim() === "") return clearSearch();
  const [firstMatch] = visibleRows();
  if (!firstMatch) return;
  showSearchLine(false);
  applySearch();
  firstMatch.querySelector(".title").focus();
}

// A click elsewhere in the page ends typing with the search applied, as Enter
// does but leaving the focus where the click put it. Switching to another
// window leaves the line as it was.
searchField.addEventListener("blur", () => {
  if (searchLine.hidden || !document.hasFocus()) return;
  showSearchLine(false);
  applySearch();
  if (searchField.value.trim() === "") giveBackInbox();
});

// Shuts the Inbox again if the search opened it.
function giveBackInbox() {
  if (!inboxOpenedBySearch) return;
  inboxOpenedBySearch = false;
  changeLayout(() => showInbox(false));
}

// Shows every tab again and puts the cursor back on its tab.
function clearSearch() {
  searchField.value = "";
  showSearchLine(false);
  applySearch();
  searchField.blur();
  restoreCursor();
  giveBackInbox();
}

// Esc closes the innermost thing open: the key list, then the search, then an
// expanded quadrant.
function escape() {
  if (!keyHelp.hidden) showKeyHelp(false);
  else if (searchField.value.trim() !== "") clearSearch();
  else expandQuadrant(null);
}

// ---- Keyboard -----------------------------------------------------------

// The rows on screen, in reading order.
function visibleRows() {
  return [...board.querySelectorAll("li.tab")].filter((row) => !row.closest("[hidden]"));
}

// The first row of each quadrant on screen that has tabs, in reading order.
function quadrantStarts() {
  const rows = visibleRows();
  return rows.filter((row, index) => row.parentElement !== rows[index - 1]?.parentElement);
}

// The keyboard cursor is the focused row. It moves `step` stops through
// `stops`, rows on screen in reading order, counting from the last stop at or
// before the cursor: J and K step through every row, across quadrants, and ⇧J
// and ⇧K through each quadrant's first row. With no cursor, as after a click
// on the page, a move first brings it back where it was.
function moveCursor(stops, step) {
  const rows = visibleRows();
  const index = rows.indexOf(document.activeElement?.closest("li.tab"));
  if (index < 0) {
    restoreCursor();
    if (document.activeElement?.closest("li.tab")) return;
  }
  const at = stops.findLastIndex((stop) => rows.indexOf(stop) <= index);
  stops[Math.min(Math.max(at + step, 0), stops.length - 1)]?.querySelector(".title").focus();
}

// Chrome gives a new tab's address bar the focus, so keys go there until the
// page has it. A button brings them in without the risk of a click on a row,
// which would open that tab.
const keysAsleep = document.getElementById("keys-asleep");

keysAsleep.addEventListener("click", () => {
  keysAsleep.blur();
  restoreCursor();
  showKeysAsleep(false);
});

function showKeysAsleep(asleep) {
  keysAsleep.hidden = !asleep;
  document.body.classList.toggle("keys-asleep", asleep);
}

document.defaultView.addEventListener("blur", () => showKeysAsleep(true));
document.defaultView.addEventListener("focus", () => showKeysAsleep(false));
showKeysAsleep(!document.hasFocus());

board.addEventListener("focusin", (event) => {
  const row = event.target.closest("li.tab");
  if (!row) return;
  cursorTabId = Number(row.dataset.tabId);
  cursorIndex = visibleRows().indexOf(row);
});

// The tab under the keyboard cursor, if any.
function cursorTab() {
  return shownTabs.get(Number(document.activeElement?.closest("li.tab")?.dataset.tabId));
}

function withCursorTab(action) {
  const tab = cursorTab();
  if (tab) action(tab);
}

// ---- Jumping ------------------------------------------------------------

// While jumping, the label of each row in view, by tab id, and the keys typed
// so far.
let jump = null;

// Whether any of the row shows, within its list's scrolled view and the window.
function inView(row) {
  const box = row.getBoundingClientRect();
  const list = row.parentElement.getBoundingClientRect();
  return box.bottom > Math.max(list.top, 0) && box.top < Math.min(list.bottom, document.defaultView.innerHeight);
}

// Shows the labels that begin with the keys typed so far, with those keys
// marked.
function drawJumpLabels() {
  for (const label of board.querySelectorAll(".jump-label")) label.remove();
  if (!jump) return;
  for (const [tabId, label] of jump.labels) {
    if (!label.startsWith(jump.typed)) continue;
    const keycap = element("kbd", "jump-label");
    keycap.setAttribute("aria-hidden", "true");
    keycap.append(element("span", "typed", jump.typed.toUpperCase()), label.slice(jump.typed.length).toUpperCase());
    rowOf(tabId)?.append(keycap);
  }
}

// F labels each row in view, in reading order. With no row in view there is
// nothing to jump to.
function startJump() {
  const rows = visibleRows().filter(inView);
  if (rows.length === 0) return;
  const labels = jumpLabels(jumpKeys, rows.length);
  jump = { labels: new Map(labels.map((label, index) => [rows[index].dataset.tabId, label])), typed: "" };
  drawJumpLabels();
  showStatus("Type a label to jump to its tab · Esc cancels");
}

function endJump() {
  jump = null;
  drawJumpLabels();
  showStatus("");
}

// Turning to the mouse or to another window ends jumping, so a later key
// press does what it usually does.
document.addEventListener("click", () => jump && endJump(), true);
document.defaultView.addEventListener("blur", () => jump && endJump());

// A key typed while jumping: a whole label puts the cursor on its row, and
// the first key of a two-key label narrows the labels to those it begins.
function typeJumpKey(key) {
  const typed = jump.typed + key;
  const [tabId] = [...jump.labels].find(([, label]) => label === typed) ?? [];
  if (tabId !== undefined) {
    endJump();
    rowOf(tabId)?.querySelector(".title").focus();
  } else if ([...jump.labels.values()].some((label) => label.startsWith(typed))) {
    jump.typed = typed;
    drawJumpLabels();
  }
}

// Labels are at most two keys long, so the only key to take back is the first.
function takeBackJumpKey() {
  jump.typed = "";
  drawJumpLabels();
}

// While jumping, keys type labels and nothing else, so a mistyped key can't
// file, close or open a tab.
function jumpKeyAction(event) {
  if (event.key === "Escape") return endJump;
  if (event.key === "Backspace") return takeBackJumpKey;
  if (event.key.length === 1) return () => typeJumpKey(event.key.toLowerCase());
  return () => {};
}

const KEY_ACTIONS = {
  Escape: escape,
  "?": () => showKeyHelp(keyHelp.hidden),
  j: () => moveCursor(visibleRows(), 1),
  k: () => moveCursor(visibleRows(), -1),
  f: startJump,
  "/": openSearch,
  i: toggleInbox,
  x: () => withCursorTab(closeTab)
};

// Held with ⇧, J and K move a whole quadrant.
const SHIFTED_KEY_ACTIONS = {
  j: () => moveCursor(quadrantStarts(), 1),
  k: () => moveCursor(quadrantStarts(), -1)
};

// Digits are read by physical key, so 1–4 work on every keyboard layout.
const QUADRANT_BY_DIGIT = Object.fromEntries(QUADRANT_KEYS.map((key, index) => [`Digit${index + 1}`, key]));

// Keys typed in the search field are the field's, except Esc and Enter. While
// an input method is composing, they all are.
function searchKeyAction(event) {
  if (event.isComposing) return undefined;
  if (event.key === "Escape") return clearSearch;
  if (event.key === "Enter") return finishTyping;
  return undefined;
}

// The action a key press asks for, or nothing when the key isn't ours: keys
// held with Ctrl, Alt or ⌘ belong to the browser. Enter on a row's title is
// handled here, not left to the button, so it opens the tab exactly once; on
// any other button it stays that button's.
function keyAction(event) {
  if (event.target === searchField) return searchKeyAction(event);
  if (event.ctrlKey || event.altKey || event.metaKey) return undefined;
  if (jump) return jumpKeyAction(event);
  const quadrantKey = QUADRANT_BY_DIGIT[event.code];
  if (quadrantKey && event.shiftKey) return () => expandQuadrant(quadrantKey);
  if (quadrantKey) return () => withCursorTab((tab) => fileTab(tab, quadrantKey));
  if (event.code === "Digit0") return () => withCursorTab(unfileTab);
  if (event.key === "Enter") {
    return document.activeElement?.classList.contains("title") ? () => openTab(cursorTab()) : undefined;
  }
  // Letters are read without their case, so Caps Lock changes nothing and ⇧
  // is what makes ⇧J and ⇧K. A key typed with ⇧, like ?, keeps its own name.
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (event.shiftKey) return SHIFTED_KEY_ACTIONS[key] ?? KEY_ACTIONS[event.key];
  return KEY_ACTIONS[key];
}

document.addEventListener("keydown", (event) => {
  const action = keyAction(event);
  if (!action) return;
  event.preventDefault();
  action();
});

// ---- Live updates -------------------------------------------------------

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
