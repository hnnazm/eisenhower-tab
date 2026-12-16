# Changelog

Each release's section here becomes its release notes. Versions follow
[Semantic Versioning](https://semver.org/), and the format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.1.0] - 2026-12-17

### Added

- Press F on the dashboard to label every tab in view with one or two keys, then type a label to move the cursor to that tab. It never opens the tab.
- ⇧J and ⇧K move the cursor to the first tab of the next or previous quadrant.
- Choose the jump keys in Settings. They default to the home row and sync across your devices.
- Press / on the dashboard to search your tabs by title or site. Every word must match, as typed or by its letters in order, and the matched letters are marked. Enter puts the cursor on the first match so the keys act on the matches, and Esc clears the search. Close all then closes only the matching Eliminate tabs.

### Fixed

- With Caps Lock on, the dashboard's letter keys work as they do without it.
- New tab pages, the dashboard and the settings page can no longer be filed into a quadrant from the popup, a shortcut, the right-click menu or the dashboard. The dashboard no longer lists them, and the popup's quadrants are disabled on them. A page filed before can still be taken out.
- Quadrant groups get their names and colours back when Chrome restores them after a restart, or reopens them with Ctrl+Shift+T. Chrome brings them back unnamed and grey, so their tabs used to drop to the Inbox and the next filing started a second group for the quadrant.
- Filing two tabs at the same moment, from the popup, the dashboard or a shortcut, no longer creates two groups for the same quadrant.

## [1.0.0] - 2026-12-12

The first release: sort your tabs into the Eisenhower Matrix with Chrome's own tab groups. Requires Chrome 104 or later. Open source under the MIT License.

### Added

- Four quadrants, each a coloured Chrome tab group: Do Now, Schedule, Delegate and Eliminate.
- The popup files the current tab into a quadrant, shows how many tabs each quadrant holds in this window, and takes the tab out again. While it's open, 1–4 file the tab and 0 removes it.
- The dashboard is your new tab page. It lists every tab in every window by quadrant and marks the one to work on as Focus. Tabs not yet sorted wait in an Inbox, shown with I.
- Keyboard control of the dashboard: J and K move, 1–4 file, 0 unfiles, Enter opens, X closes, ⇧1–4 expands a quadrant, Esc goes back and ? lists every key.
- Opening a tab from the dashboard switches to it and closes the dashboard.
- Close every Eliminate tab at once, after confirming.
- Dashboard rows show each site's icon from Chrome's own favicon cache; nothing is fetched from the sites.
- Keyboard shortcuts: Alt+Shift+1, 2 and 3 file the current tab into Do Now, Schedule and Delegate, and Alt+Shift+0 opens the dashboard. Eliminate and "Remove from quadrant" can be bound at chrome://extensions/shortcuts.
- Right-click a page or the toolbar icon to file the tab or remove it from its quadrant.
- Settings to rename the quadrants and to see every shortcut.
- Light and dark themes that follow your system.
