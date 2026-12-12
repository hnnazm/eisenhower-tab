// The four Eisenhower Matrix quadrants and their default labels.
export const QUADRANTS = {
  do: { key: "do", title: "🔥 Do Now", subtitle: "Urgent & Important", color: "red" },
  schedule: { key: "schedule", title: "📅 Schedule", subtitle: "Important, Not Urgent", color: "blue" },
  delegate: { key: "delegate", title: "👥 Delegate", subtitle: "Urgent, Not Important", color: "yellow" },
  eliminate: { key: "eliminate", title: "🗑️ Eliminate", subtitle: "Not Urgent, Not Important", color: "grey" }
};

// The quadrants with the given saved labels in place of the defaults. A blank
// label means the default.
export function applyLabels(labels = {}) {
  return Object.fromEntries(
    Object.entries(QUADRANTS).map(([key, quadrant]) => [
      key,
      { ...quadrant, title: labels[key]?.trim() || quadrant.title }
    ])
  );
}

export async function loadQuadrants() {
  const { labels } = await chrome.storage.sync.get("labels");
  return applyLabels(labels);
}
