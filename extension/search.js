// Matching for the dashboard's search: what a row shows (its title and host)
// against what was typed.

// Lowercases the text and drops its accents, so "Café" reads as "cafe". Each
// letter of the result keeps the [start, end) of the character it came from,
// so a match can be marked in the text as shown.
function fold(text) {
  let folded = "";
  const origins = [];
  let start = 0;
  for (const character of text) {
    const plain = character.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (let i = 0; i < plain.length; i += 1) origins.push([start, start + character.length]);
    folded += plain;
    start += character.length;
  }
  return { folded, origins };
}

function isWordStart(text, at) {
  return at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1]);
}

// Where the needle occurs in the field, as one stretch of the field's text:
// the first occurrence that starts a word, else the first.
function substringMatch(needle, field) {
  const { folded, origins } = field;
  let at = folded.indexOf(needle);
  for (let next = at; next >= 0; next = folded.indexOf(needle, next + 1)) {
    if (isWordStart(folded, next)) {
      at = next;
      break;
    }
  }
  if (at < 0) return null;
  return [[origins[at][0], origins[at + needle.length - 1][1]]];
}

// Whether the letters occur in order in the text from the given offset on.
function fitsFrom(letters, text, from) {
  let at = from;
  for (const letter of letters) {
    at = text.indexOf(letter, at);
    if (at < 0) return false;
    at += 1;
  }
  return true;
}

// The needle's letters in order anywhere in the field, one stretch per letter.
// Each letter takes the next start of a word that leaves room for the letters
// after it, else its next occurrence.
function scatteredMatch(needle, field) {
  const { folded, origins } = field;
  if (!fitsFrom(needle, folded, 0)) return null;
  const marks = [];
  let from = 0;
  for (let i = 0; i < needle.length; i += 1) {
    const rest = needle.slice(i + 1);
    let at = folded.indexOf(needle[i], from);
    for (let next = at; next >= 0 && fitsFrom(rest, folded, next + 1); next = folded.indexOf(needle[i], next + 1)) {
      if (isWordStart(folded, next)) {
        at = next;
        break;
      }
    }
    marks.push(origins[at]);
    from = at + 1;
  }
  return marks;
}

// Sorts stretches and joins those that overlap or touch.
function inOrder(stretches) {
  const joined = [];
  for (const [start, end] of [...stretches].sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else joined.push([start, end]);
  }
  return joined;
}

// The stretches of the title and the host the search matched, as [start, end)
// offsets in order, or null when it doesn't match. Every word of the search
// must match the title or the host: as written where it can, else by its
// letters in order. An empty search matches every row.
export function matchSearch(search, { title, host }) {
  const fields = { title: fold(title), host: fold(host) };
  const marks = { title: [], host: [] };
  const needles = search.split(/\s+/).map((word) => fold(word).folded).filter(Boolean);
  for (const needle of needles) {
    const found = [substringMatch, scatteredMatch]
      .flatMap((match) => ["title", "host"].map((name) => [name, match(needle, fields[name])]))
      .find(([, at]) => at);
    if (!found) return null;
    marks[found[0]].push(...found[1]);
  }
  return { title: inOrder(marks.title), host: inOrder(marks.host) };
}
