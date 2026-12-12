// Brings the tab to the front: makes it its window's active tab and focuses
// that window.
export async function focusTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}
