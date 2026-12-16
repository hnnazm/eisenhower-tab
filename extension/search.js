// Matching for the dashboard's search: what a row shows (its title and host)
// against what was typed.

// Whether the row matches the search; an empty search matches every row.
export function matchesSearch(search, { title, host }) {
  const needle = search.trim().toLowerCase();
  return title.toLowerCase().includes(needle) || host.toLowerCase().includes(needle);
}
