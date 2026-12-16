# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
People who install a Chrome extension from the Chrome Web Store because they keep too many tabs open. Most have never heard the term "Eisenhower matrix", so every surface has to make the four quadrants explain themselves: what each one means and what belongs there.

They triage mostly from the keyboard. They press a shortcut on the tab in front of them and move on. The popup and the dashboard are where they check state and fix mistakes, not where triage mainly happens.

The dashboard is also their new tab page. They see it many times a day, often for a second or two before typing an address, so it has to read at a glance and work entirely from the keyboard. The first thing it tells them is which tab to focus on now.

## Product Purpose
Sort open tabs by urgency and importance into four quadrants: Do Now, Schedule, Delegate, Eliminate. Then act on them: switch to a tab, move it, or close what doesn't matter. Success is a smaller, deliberate set of open tabs, where the urgent and important ones are easy to find, and closing the rest feels safe.

## Positioning
Chrome's native tab groups are the only state. A quadrant is just a tab group whose title matches the quadrant's label, so the tab strip, the popup, the dashboard and the context menu always agree. The one thing kept beside the groups is a local list of fingerprints of filed pages, read only to name groups again when Chrome restores them without their titles; it never decides where a tab belongs. Uninstalling leaves ordinary tab groups behind.

## Operating Context
- **Keyboard:** Alt+Shift+1–3 toggle the current tab in or out of Do Now, Schedule and Delegate, and Alt+Shift+0 opens the dashboard. Chrome lets an extension suggest at most four shortcuts, so Eliminate and removing a tab from its quadrant have commands with no default key. Users bind or change keys at chrome://extensions/shortcuts, because Chrome doesn't let extensions set shortcuts.
- **Context menu:** right-clicking the page or the toolbar icon offers the same actions.
- **Popup:** opens on the toolbar icon. It shows the current tab, the four quadrants with this window's counts and shortcuts, and links to the dashboard and settings. While it is open, 1–4 file the current tab and 0 takes it out. On a page that can't be filed, its quadrants are disabled and it says so.
- **Dashboard:** Chrome's new tab page, also reachable from the popup. It lists every tab in every window by quadrant, plus an Inbox for untriaged tabs, leaving out pages that can't be filed. Each row offers switch, move, remove and close, all reachable from the keyboard. J and K move the cursor a row at a time and ⇧J and ⇧K a quadrant at a time. F labels every row in view with one or two keys, the home row unless changed in settings, and typing a label moves the cursor there without opening the tab. The page has Close all for Eliminate behind an in-page confirmation. It updates live as tabs and groups change anywhere. / searches the tabs by title or site: each word matches as typed or by its letters in order, other rows hide and the matched letters are marked. Enter puts the cursor on the first match so the keys act on matches only, and Esc clears the search. Opening a tab from it switches to that tab and closes the dashboard, so new tabs don't pile up. On a new tab Chrome gives the address bar the focus, so the page says to click it before the keys work.
- **Options page:** sets quadrant labels and the dashboard's jump keys (both synced across devices), and lists the shortcuts, with a link to change them. Jump keys are letters or digits, each used once, at least two.

## Capabilities and Constraints
- Manifest V3 extension. Vanilla ES modules with no build step. Chrome 104+, the first stable release with the favicon API.
- Permissions: tabs, tabGroups, contextMenus, storage, favicon. Because tabs is already granted, favicon adds no install warning. Tab icons come from Chrome's own favicon cache and are never fetched from the sites.
- The popup is constrained by Chrome's popup size limits.
- Chrome's new tab override is fixed in the manifest. Users can't switch it off in the extension's settings, only by disabling the extension.
- Chrome restores groups without the titles and colours an extension gave them: the last session's after a restart, and those it reopens later with Ctrl+Shift+T or from History. The extension keeps SHA-256 fingerprints of the last 500 pages seen in a quadrant (filed, opened later in a filed tab, or in a tab dragged into a quadrant's group), with their quadrants, in chrome.storage.local, which isn't synced. It gives an unnamed group its quadrant's name and colour back when more than half the group's pages were filed in that quadrant. It only does this for groups open at startup or made in the 10 seconds after, and for later new groups whose tabs all opened in the last 10 seconds. Named groups are never changed, and two groups for one quadrant in a window are not merged.
- New tab pages and the extension's own pages (the dashboard, settings) can't be filed by any route, and are neither listed nor counted. Chrome reports the dashboard on a new tab as chrome://newtab/. Chrome can't stop a user dragging one into a group by hand; such a page can still be taken out. Other extensions' pages, such as a tab suspender's, and other chrome:// pages can be filed.
- All surfaces are tested with node --test and jsdom. Element ids, classes, data attributes and ARIA states used by the tests are part of the contract.
- Quadrant labels are user-editable. Every surface must handle any label length and any characters, including emoji or none.
- Tab titles are untrusted page content and are rendered as text only.
- **The focus tab:** the first Do Now tab in tab-strip order (by window, then position). When Do Now is empty, it's the first Schedule tab. When both are empty, the page asks the user to sort the Inbox. Delegate and Eliminate are never the focus. Enter switches to it. Nothing beyond the tab groups is stored to decide it.

## Brand Commitments
- Each quadrant keeps its Chrome tab-group colour: Do Now red, Schedule blue, Delegate yellow, Eliminate grey. Extension pages must match what the user sees in the tab strip.
- Every page follows the operating system's light or dark setting.
- Nothing else visual is binding. The emoji in the default labels are not a commitment.

## Evidence on Hand
- No users, testimonials, store listing, screenshots or metrics exist yet. None may be invented.
- Icons: extension/icons/icon16.png, icon32.png, icon48.png, icon128.png.

## Product Principles
1. Focus first. A new tab answers "what now?" before anything else: one tab, named, one keystroke away.
2. The tab strip is the truth. Every surface reflects Chrome's tab groups as they are, and nothing beside them decides where a tab belongs. The list of filed pages only names groups that Chrome restores unnamed.
3. Keyboard first. Every surface shows the shortcuts, so using the mouse teaches the keys. The dashboard itself is driven from the keyboard.
4. Explain the matrix in place. A first-time user should understand each quadrant from its own label and description, with no separate tutorial.
5. Closing is safe and deliberate. Destructive bulk actions ask first, inside the page, and say exactly what they will do.
