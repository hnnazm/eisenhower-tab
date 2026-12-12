import {
  QUADRANTS,
  countTabsByQuadrant,
  getTabQuadrant,
  removeTabFromQuadrant,
  toggleTabQuadrant
} from "../quadrants.js";

const titleElement = document.getElementById("current-tab-title");
const statusElement = document.getElementById("status");
const removeButton = document.getElementById("remove");

function span(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

const quadrantButtons = Object.values(QUADRANTS).map((quadrant) => {
  const button = document.createElement("button");
  button.className = "quadrant";
  button.dataset.key = quadrant.key;
  button.append(span("label", quadrant.title), span("sub", quadrant.subtitle), span("count", "0"));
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
  const tab = await currentTab();
  const counts = await countTabsByQuadrant(tab.windowId);
  const currentKey = await getTabQuadrant(tab);
  for (const button of quadrantButtons) {
    const isCurrent = button.dataset.key === currentKey;
    button.querySelector(".count").textContent = String(counts[button.dataset.key]);
    button.classList.toggle("current", isCurrent);
    button.setAttribute("aria-pressed", String(isCurrent));
  }
  removeButton.disabled = currentKey === null;
  titleElement.textContent = tab.title || "Current tab";
}

// Runs a change to the current tab, then redraws and reports it.
async function act(change) {
  const message = await change(await currentTab());
  await render();
  statusElement.textContent = message;
}

for (const button of quadrantButtons) {
  const quadrant = QUADRANTS[button.dataset.key];
  button.addEventListener("click", () =>
    act(async (tab) =>
      (await toggleTabQuadrant(tab.id, quadrant.key)) === "removed"
        ? `Removed from ${quadrant.title}`
        : `Moved to ${quadrant.title}`
    )
  );
}

removeButton.addEventListener("click", () =>
  act(async (tab) => {
    const removedKey = await removeTabFromQuadrant(tab.id);
    return removedKey ? `Removed from ${QUADRANTS[removedKey].title}` : "Not in a quadrant";
  })
);

render();
