// The keys for jumping to a tab row on the dashboard: F labels each row in
// view with one or two of them, and typing a label puts the cursor there.
export const DEFAULT_JUMP_KEYS = "asdfghjkl";

// Labels of one or two keys for `count` rows, in the keys' order. The first
// rows get single keys, as many as still leave enough two-key labels for the
// rest, and the two-key labels start with the keys not used alone, so no label
// begins another. At most keys² rows get a label.
export function jumpLabels(keys, count) {
  const all = [...keys];
  const singles = count <= all.length ? count : Math.floor((all.length ** 2 - count) / (all.length - 1));
  const labels = all.slice(0, Math.max(singles, 0));
  for (const first of all.slice(labels.length)) {
    for (const second of all) labels.push(first + second);
  }
  return labels.slice(0, count);
}
