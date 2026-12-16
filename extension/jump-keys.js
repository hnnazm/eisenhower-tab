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

// Reads jump keys as typed in settings: case and spaces don't count. Keys are
// letters or digits in any script, each used once, and at least two, so every
// label can be typed. Returns { keys }, empty for none, or { error } saying
// which rule was broken.
export function parseJumpKeys(text) {
  const keys = [...text.normalize("NFC").toLowerCase().replace(/\s/gu, "")];
  if (keys.length === 0) return { keys: "" };
  const other = keys.find((key) => !/^[\p{L}\p{N}]$/u.test(key));
  if (other) return { error: `Use letters and digits only, not "${other}".` };
  const repeated = keys.find((key, index) => keys.indexOf(key) !== index);
  if (repeated) return { error: `Each key can only be used once: ${repeated.toUpperCase()}.` };
  if (keys.length < 2) return { error: "Use at least 2 keys." };
  return { keys: keys.join("") };
}

// The saved jump keys, or the default when none are saved. Storage arrives by
// sync and may hold anything, so saved keys that break the rules count as none.
export async function loadJumpKeys() {
  const { jumpKeys } = await chrome.storage.sync.get("jumpKeys");
  return (typeof jumpKeys === "string" && parseJumpKeys(jumpKeys).keys) || DEFAULT_JUMP_KEYS;
}
