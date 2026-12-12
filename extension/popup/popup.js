import { QUADRANTS, countTabsByQuadrant } from "../quadrants.js";

function span(className, text = "") {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

const buttons = Object.values(QUADRANTS).map((quadrant) => {
  const button = document.createElement("button");
  button.className = "quadrant";
  button.dataset.key = quadrant.key;
  button.append(span("label", quadrant.title), span("sub", quadrant.subtitle), span("count", "0"));
  document.getElementById("grid").append(button);
  return button;
});

async function render() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const counts = await countTabsByQuadrant(tab.windowId);
  for (const button of buttons) {
    button.querySelector(".count").textContent = String(counts[button.dataset.key]);
  }
  document.getElementById("current-tab-title").textContent = tab.title || "Current tab";
}

render();
