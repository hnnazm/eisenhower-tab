// Brings the tab to the front: makes it its window's active tab and focuses
// that window.
export async function focusTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

// Switches to the dashboard if it is already open, so repeated opens don't pile
// up duplicate dashboards; otherwise opens one.
export async function openDashboard() {
  const url = chrome.runtime.getURL("dashboard/dashboard.html");
  const existing = (await chrome.tabs.query({})).find((tab) => tab.url === url);
  if (existing) {
    await focusTab(existing);
  } else {
    await chrome.tabs.create({ url });
  }
}
