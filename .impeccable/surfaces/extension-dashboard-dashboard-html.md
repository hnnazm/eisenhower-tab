---
version: 1
slug: "extension-dashboard-dashboard-html"
primary_target: "extension/dashboard/dashboard.html"
related_targets: ["extension/popup/popup.html","extension/options/options.html"]
---

## Scope

The extension's three pages share one visual world:
- **Dashboard** (`extension/dashboard/dashboard.html`): also Chrome's new tab page. Operate mode.
- **Popup** (`extension/popup/popup.html`).
- **Options page** (`extension/options/options.html`).

**Audience and job:** Web Store users who triage tabs mostly by keyboard. A new tab must say what to focus on first.

**Constraints:**
- The DOM hooks the tests use: ids, classes, `data-*` and `aria-pressed`.
- Chrome group colours.
- Follow the system light/dark setting.

**Steers from the decision round:**
- No page header.
- The focus tab is marked in place, inside Do Now.
- Each quadrant can expand to fill the page.
- The Inbox is hidden by default.
- Header boldness comes from design, not heavier text.

## Direction contract

**THESIS:** Each quadrant opens behind its own divider: a full band in its Chrome group colour, with the shortcut key on the tab rising above it. This refuses the category default of four same-size grey cards with coloured dots.

**OWN-WORLD:**
- Chrome's surface tones, light and dark.
- Group-colour header bands with a protruding key tab.
- Plain list rows like tab-strip hover rows.
- Ordinary text weights.
- Keycaps for every action.

**STORY:** A glance shows the focus tab and the balance of the four quadrants. You act from the keyboard (J/K, 1–4, 0, ↵, X, ⇧1–4, I, ?), and the page teaches those keys as you go.

**FIRST VIEWPORT:**
- No header. A 2×2 of the four quadrants fills the viewport.
- Each quadrant opens with a band holding its key tab, name, subtitle, expand key and count.
- The focus row leads Do Now, tinted, with the keyboard cursor already on it.
- A key legend sits bottom-left, and the "Inbox · N to sort" chip bottom-right.

**FORM:** Divider Tabs (bold bands), #1 of three grounded candidates in the safer-register lineup. seed:93507fa0106e861e

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
