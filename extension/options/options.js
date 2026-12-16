import { DASHBOARD_COMMAND_ID, QUADRANTS, REMOVE_ACTION_ID, applyLabels, loadQuadrants, quadrantActionId } from "../config.js";
import { DEFAULT_JUMP_KEYS, parseJumpKeys } from "../jump-keys.js";

const statusElement = document.getElementById("status");

// Chrome's own command for opening the popup.
const OPEN_POPUP_COMMAND = "_execute_action";

function labelField(quadrant, value) {
  const label = document.createElement("label");
  label.htmlFor = `label-${quadrant.key}`;
  label.textContent = quadrant.subtitle;
  const input = document.createElement("input");
  input.id = `label-${quadrant.key}`;
  input.name = quadrant.key;
  input.placeholder = quadrant.title;
  input.value = value ?? "";
  const field = document.createElement("div");
  field.className = "field";
  field.append(label, input);
  return field;
}

function showLabelFields(labels) {
  document
    .getElementById("label-fields")
    .replaceChildren(...Object.values(QUADRANTS).map((quadrant) => labelField(quadrant, labels[quadrant.key])));
}

const jumpKeysInput = document.getElementById("jump-keys");
jumpKeysInput.placeholder = DEFAULT_JUMP_KEYS;

// Both settings are read at once, so the page fills in together.
async function renderFields() {
  const { labels = {}, jumpKeys = "" } = await chrome.storage.sync.get(["labels", "jumpKeys"]);
  showLabelFields(labels);
  jumpKeysInput.value = jumpKeys;
}

// Trimmed field values, keyed by quadrant.
function fieldValues() {
  return Object.fromEntries(
    Object.keys(QUADRANTS).map((key) => [key, document.getElementById(`label-${key}`).value.trim()])
  );
}

// Only labels that differ from the default are stored, so blank fields and
// default titles keep following the built-in names.
function customLabels(values) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => value && value !== QUADRANTS[key].title)
  );
}

// Groups are matched to quadrants by title, so two quadrants must never end
// up with the same one once defaults fill in the blanks.
function duplicateTitle(labels) {
  const titles = Object.values(applyLabels(labels)).map((quadrant) => quadrant.title);
  return titles.find((title, index) => titles.indexOf(title) !== index) ?? null;
}

// Each card reports in its own status line; the labels' is the default.
function showStatus(message, { isError = false, element = statusElement } = {}) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

document.getElementById("labels").addEventListener("submit", async (event) => {
  event.preventDefault();
  const labels = customLabels(fieldValues());
  const duplicate = duplicateTitle(labels);
  if (duplicate) {
    showStatus(`Two quadrants can't share the label "${duplicate}".`, { isError: true });
    return;
  }
  try {
    await chrome.storage.sync.set({ labels });
    showStatus("Saved");
  } catch (error) {
    showStatus(error.message, { isError: true });
  }
});

document.getElementById("reset").addEventListener("click", async () => {
  await chrome.storage.sync.remove("labels");
  showLabelFields({});
  showStatus("Reset to defaults");
});

const jumpKeysStatus = document.getElementById("jump-keys-status");

document.getElementById("jump-keys-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { keys, error: brokenRule } = parseJumpKeys(jumpKeysInput.value);
  if (brokenRule) {
    showStatus(brokenRule, { isError: true, element: jumpKeysStatus });
    return;
  }
  // Like labels, only keys that differ from the default are stored.
  const custom = keys === DEFAULT_JUMP_KEYS ? "" : keys;
  try {
    if (custom) await chrome.storage.sync.set({ jumpKeys: custom });
    else await chrome.storage.sync.remove("jumpKeys");
    jumpKeysInput.value = custom;
    showStatus("Saved", { element: jumpKeysStatus });
  } catch (error) {
    showStatus(error.message, { isError: true, element: jumpKeysStatus });
  }
});

document.getElementById("jump-keys-reset").addEventListener("click", async () => {
  await chrome.storage.sync.remove("jumpKeys");
  jumpKeysInput.value = "";
  showStatus("Reset to default", { element: jumpKeysStatus });
});

// A bound shortcut shows as a keycap; an unbound one says so in words.
function shortcutRow(action, shortcut) {
  const row = document.createElement("tr");
  const actionCell = document.createElement("td");
  actionCell.textContent = action;
  const shortcutCell = document.createElement("td");
  if (shortcut) {
    const keycap = document.createElement("kbd");
    keycap.textContent = shortcut;
    shortcutCell.append(keycap);
  } else {
    shortcutCell.textContent = "Not set";
    shortcutCell.className = "unset";
  }
  row.append(actionCell, shortcutCell);
  return row;
}

// Quadrant actions are listed under their current label.
async function renderShortcuts() {
  const quadrants = await loadQuadrants();
  const commands = await chrome.commands.getAll();
  const shortcutOf = new Map(commands.map((command) => [command.name, command.shortcut]));
  const actions = [
    ...Object.values(quadrants).map((quadrant) => [quadrant.title, quadrantActionId(quadrant.key)]),
    ["Remove from quadrant", REMOVE_ACTION_ID],
    ["Open the dashboard", DASHBOARD_COMMAND_ID],
    ["Open the popup", OPEN_POPUP_COMMAND]
  ];
  document
    .querySelector("#shortcuts tbody")
    .replaceChildren(...actions.map(([action, name]) => shortcutRow(action, shortcutOf.get(name))));
}

document.getElementById("change-shortcuts").addEventListener("click", () => {
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});

// Quadrant actions are named by label, wherever the labels were changed.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.labels) renderShortcuts();
});

// Shortcuts are changed in another tab, so re-read them on coming back.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") renderShortcuts();
});

renderFields();
renderShortcuts();
