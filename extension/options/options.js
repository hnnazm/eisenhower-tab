import { QUADRANTS, applyLabels } from "../config.js";

const statusElement = document.getElementById("status");

async function savedLabels() {
  const { labels = {} } = await chrome.storage.sync.get("labels");
  return labels;
}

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

async function renderFields() {
  const labels = await savedLabels();
  document
    .getElementById("label-fields")
    .replaceChildren(...Object.values(QUADRANTS).map((quadrant) => labelField(quadrant, labels[quadrant.key])));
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

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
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
  await renderFields();
  showStatus("Reset to defaults");
});

renderFields();
