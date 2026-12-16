---
name: Eisenhower Tab Matrix
description: Chrome's own tab groups, laid out as a four-quadrant matrix you read at a glance on every new tab.
colors:
  do: "#d93025"
  schedule: "#1a73e8"
  delegate: "#f9ab00"
  eliminate: "#5f6368"
  inbox: "#e8eaed"
  on-do: "#ffffff"
  on-schedule: "#ffffff"
  on-delegate: "#1f1f1f"
  on-eliminate: "#ffffff"
  on-inbox: "#1f1f1f"
  do-tint: "#fce8e6"
  schedule-tint: "#e8f0fe"
  delegate-tint: "#fef7e0"
  eliminate-tint: "#f1f3f4"
  band-wash: "rgba(0, 0, 0, 0.14)"
  primary: "#0b57d0"
  on-primary: "#ffffff"
  link: "#0b57d0"
  ring: "#0b57d0"
  danger: "#b3261e"
  page: "#f8f9fa"
  surface: "#ffffff"
  ink: "#1f1f1f"
  muted: "#5e5e5e"
  muted-on-tint: "#5e5e5e"
  line: "#e3e3e3"
  hover: "#f1f3f4"
  press: "#e3e3e3"
  selection: "#d3e3fd"
  scroll: "#c4c7c5"
  do-dark: "#f28b82"
  schedule-dark: "#8ab4f8"
  delegate-dark: "#fdd663"
  eliminate-dark: "#bdc1c6"
  inbox-dark: "#3c4043"
  on-do-dark: "#202124"
  on-schedule-dark: "#202124"
  on-delegate-dark: "#202124"
  on-eliminate-dark: "#202124"
  on-inbox-dark: "#e8eaed"
  do-tint-dark: "#493a3b"
  schedule-tint-dark: "#39404e"
  delegate-tint-dark: "#474235"
  eliminate-tint-dark: "#3b3c3f"
  band-wash-dark: "rgba(0, 0, 0, 0.12)"
  primary-dark: "#a8c7fa"
  on-primary-dark: "#062e6f"
  link-dark: "#a8c7fa"
  ring-dark: "#8ab4f8"
  danger-dark: "#f28b82"
  page-dark: "#202124"
  surface-dark: "#292a2d"
  ink-dark: "#e8eaed"
  muted-dark: "#9aa0a6"
  muted-on-tint-dark: "#b4b8bd"
  line-dark: "#3c4043"
  hover-dark: "#35363a"
  press-dark: "#44474b"
  selection-dark: "rgba(138, 180, 248, 0.35)"
  scroll-dark: "#5f6368"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.4
  title:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.4
  focus-title:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "\"tnum\""
  subtitle:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  meta:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
  key-numeral:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1
  count:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1
  keycap:
    fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1
rounded:
  keycap: "4px"
  chip: "6px"
  control: "8px"
  key-tab: "10px"
  count: "11px"
  card: "12px"
  pill: "18px"
spacing:
  hair: "4px"
  tight: "6px"
  snug: "8px"
  row: "10px"
  base: "12px"
  gutter: "16px"
  loose: "20px"
  key-tab-rise: "22px"
  section: "24px"
  page: "40px"
components:
  quadrant-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  band-do:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
    typography: "{typography.title}"
    height: "52px"
    padding: "0 10px 0 16px"
  band-schedule:
    backgroundColor: "{colors.schedule}"
    textColor: "{colors.on-schedule}"
    typography: "{typography.title}"
    height: "52px"
    padding: "0 10px 0 16px"
  band-delegate:
    backgroundColor: "{colors.delegate}"
    textColor: "{colors.on-delegate}"
    typography: "{typography.title}"
    height: "52px"
    padding: "0 10px 0 16px"
  band-eliminate:
    backgroundColor: "{colors.eliminate}"
    textColor: "{colors.on-eliminate}"
    typography: "{typography.title}"
    height: "52px"
    padding: "0 10px 0 16px"
  band-inbox:
    backgroundColor: "{colors.inbox}"
    textColor: "{colors.on-inbox}"
    typography: "{typography.title}"
    rounded: "{rounded.card}"
    height: "52px"
    padding: "0 10px 0 16px"
  key-tab:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
    typography: "{typography.key-numeral}"
    rounded: "{rounded.key-tab}"
    height: "23px"
    width: "52px"
    padding: "0 16px"
  band-count:
    backgroundColor: "{colors.on-do}"
    textColor: "{colors.do}"
    typography: "{typography.count}"
    rounded: "{rounded.count}"
    height: "22px"
    width: "28px"
    padding: "0 8px"
  band-button:
    backgroundColor: "transparent"
    textColor: "{colors.on-do}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "30px"
    padding: "0 10px"
  band-button-hover:
    backgroundColor: "{colors.band-wash}"
  band-confirm-close:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.danger}"
    rounded: "{rounded.control}"
    height: "30px"
    padding: "0 10px"
  band-confirm-close-hover:
    backgroundColor: "{colors.hover}"
  tab-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 12px"
  tab-row-hover:
    backgroundColor: "{colors.hover}"
  focus-row:
    backgroundColor: "{colors.do-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.focus-title}"
    rounded: "{rounded.control}"
    height: "52px"
    padding: "0 12px"
  focus-mark:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
    typography: "{typography.label}"
    rounded: "{rounded.key-tab}"
    padding: "2px 8px"
  quadrant-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    size: "26px"
  quadrant-chip-hover:
    textColor: "{colors.ink}"
  quadrant-chip-pressed:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
  row-close:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.chip}"
    size: "28px"
  row-close-hover:
    backgroundColor: "{colors.press}"
    textColor: "{colors.ink}"
  window-badge:
    textColor: "{colors.muted}"
    rounded: "{rounded.chip}"
    padding: "1px 6px"
  keycap:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.keycap}"
    rounded: "{rounded.keycap}"
    height: "20px"
    width: "20px"
    padding: "0 5px"
  jump-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.link}"
    typography: "{typography.label}"
    rounded: "{rounded.keycap}"
    height: "22px"
    padding: "0 4px"
  search-line:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 12px 0 8px"
  search-mark:
    textColor: "{colors.link}"
  inbox-toggle:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "34px"
    padding: "0 6px 0 12px"
  inbox-toggle-hover:
    backgroundColor: "{colors.hover}"
  inbox-toggle-open:
    backgroundColor: "{colors.press}"
  keys-asleep-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.link}"
    rounded: "{rounded.control}"
    height: "30px"
    padding: "0 12px"
  key-list:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px 20px"
  link-button:
    backgroundColor: "transparent"
    textColor: "{colors.link}"
    rounded: "{rounded.control}"
    height: "30px"
    padding: "0 10px"
  link-button-hover:
    backgroundColor: "{colors.hover}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.link}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 16px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 12px"
  quadrant-badge:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
    rounded: "{rounded.chip}"
    height: "22px"
    width: "28px"
  settings-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "20px 24px 24px"
  popup-quadrant:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.key-tab}"
    padding: "0 0 10px"
  popup-quadrant-current:
    backgroundColor: "{colors.do-tint}"
  popup-band:
    backgroundColor: "{colors.do}"
    textColor: "{colors.on-do}"
    height: "34px"
    padding: "0 44px 0 10px"
---

# Design System: Eisenhower Tab Matrix

## Overview

**Creative North Star: "Divider Tabs"**

The extension looks like part of Chrome. It uses Chrome's surface greys, the same group colours the user sees in the tab strip, and the system face at Chrome's ordinary weights. One device makes it its own: each quadrant opens behind a divider, a full-width band in its tab-group colour, with the quadrant's shortcut key on a tab that rises above the band's top-left corner, like the dividers in a card file. The band is the loudest thing on any page. It gets that from colour and shape, not from heavier type.

Density matches a tab strip: plain list rows, a hover tone, and nothing else at rest. A row's actions appear only under the pointer or the keyboard cursor. Every action has a keycap beside it, so using the mouse teaches the keys. The dashboard has no page header, because the 2×2 of dividers is the page. Light and dark follow the system setting, and neither is an afterthought.

Rejected: four same-size grey cards with coloured dots, the category default the bands replace; any colour that disagrees with the tab strip; and boldness bought with heavier text.

**Key Characteristics:**
- Chrome's own surfaces, light and dark, switched by the system setting.
- Group-colour bands with a protruding key tab: the system's one signature.
- Plain rows like the tab strip's hover rows; the focus tab is marked in place with a tint.
- Ordinary text weights, with 700 kept for numerals.
- A keycap beside every action.
- Flat surfaces with a hairline and a faint shadow; a single lifted popover.

## Colors

Chrome's neutral surfaces carry four borrowed accents, the tab-group colours, each used at full strength for its band and as a pale tint for its focus row. Every token has a light value and a dark value (the `-dark` keys), and `prefers-color-scheme` switches between them.

### Primary
- **Do Now Red** (#d93025 light, #f28b82 dark): the Do Now band, key tab, focus mark, pressed chip 1 and numbered badge 1. Chrome's red group.
- **Schedule Blue** (#1a73e8 light, #8ab4f8 dark): the Schedule band and its key-2 shapes. Chrome's blue group.
- **Delegate Yellow** (#f9ab00 light, #fdd663 dark): the Delegate band and its key-3 shapes. Chrome's yellow group. It is the one light-mode band that takes dark text.
- **Eliminate Grey** (#5f6368 light, #bdc1c6 dark): the Eliminate band and its key-4 shapes. Chrome's grey group.
- **On-colours** (`on-do`, `on-schedule`, `on-delegate`, `on-eliminate`): text and icons on a band. In light that means white on red, blue and grey, and near-black (#1f1f1f) on yellow. In dark it means #202124 on every pastel band.
- **Group tints** (`do-tint` #fce8e6 / #493a3b, `schedule-tint` #e8f0fe / #39404e, `delegate-tint` #fef7e0 / #474235, `eliminate-tint` #f1f3f4 / #3b3c3f): the ground of the focus row and of the popup's current quadrant. Nowhere else.
- **Band Shade** (`band-wash`, black at 14% light / 12% dark): laid over a band under a hovered band button. It only ever darkens the band.

### Secondary
- **Chrome Action Blue** (`primary`, `link`, `ring`: #0b57d0 light; #a8c7fa link and primary, #8ab4f8 ring in dark): links, the focus ring, the keyboard cursor and the jump labels that mark where it can go, the letters a search matched and the search's marker, the "Use the keys here" button, and the one filled button (Save in settings). It is Chrome's UI blue, not Schedule's group blue, and the two are never swapped.

### Tertiary
- **Alert Red** (`danger`, #b3261e light / #f28b82 dark): error status text, and the Close confirmation that appears after Close all asks first.

### Neutral
- **Chrome Page Grey** (`page`, #f8f9fa / #202124): the page behind the cards, the key bar and the popup.
- **Card Surface** (`surface`, #ffffff / #292a2d): quadrant cards, settings cards, rows, chips, keycaps and fields.
- **Ink** (`ink`, #1f1f1f / #e8eaed): titles and body text.
- **Muted Grey** (`muted`, #5e5e5e / #9aa0a6): hostnames, subtitles off the band, keycap legends, unpressed chip digits, empty-state text and the key-bar legend.
- **Muted on Tint** (`muted-on-tint`, #5e5e5e / #b4b8bd): secondary text on a group tint.
- **Hairline** (`line`, #e3e3e3 / #3c4043): 1px borders on cards, chips, keycaps, fields and table rules.
- **Hover Grey** (`hover`, #f1f3f4 / #35363a) and **Press Grey** (`press`, #e3e3e3 / #44474b): the row and button hover tone, and the pressed or open tone (the open Inbox toggle, the row close button on hover).
- **Inbox Grey** (`inbox`, #e8eaed / #3c4043, text `on-inbox`): the Inbox band, which belongs to no tab group and so takes a neutral.
- **Selection** (`selection`, #d3e3fd / translucent blue) and **Scrollbar** (`scroll`, #c4c7c5 / #5f6368): text selection and the thin scrollbars inside quadrant lists.

### Named Rules
**The Tab Strip Rule.** A quadrant's colour is the Chrome tab-group colour the user sees in the tab strip: Do Now red, Schedule blue, Delegate yellow, Eliminate grey, in both schemes. It is never re-hued, lightened or replaced with a brand colour.

**The Whole Band Rule.** Group colour arrives as a filled shape: a band, a key tab, a focus mark, a pressed chip, a numbered badge, or the numerals of a count pill. It is never reduced to a coloured dot or a stripe down the side of a card or row. That is the category default this system refuses.

**The On-Colour Rule.** Text on a band always uses that band's on-colour, never plain ink. White on Schedule blue measures 4.51:1, the thinnest margin in the system (white on Do Now red is 4.77:1). It passes with no headroom, so nothing that lightens the blue is ever laid over it.

**The Tint Rule.** Secondary text on a group tint uses `muted-on-tint`, which holds at least 5.50:1 on the light tints and 5.02:1 on the dark ones. Plain `muted` is for the card surface, where the dark value measures 5.43:1.

## Typography

**Display Font:** none. The system has no display tier.
**Body Font:** system-ui (with -apple-system, "Segoe UI", Roboto, sans-serif)
**Label/Mono Font:** the same family, with tabular numerals set on the body so counts don't jitter.

**Character:** Chrome's own UI face at Chrome's own weights. The type reads as part of the browser and leaves the emphasis to the bands.

### Hierarchy
- **Headline** (500, 22px, 1.4): the settings page title, and nowhere else.
- **Title** (600, 16px, 1.4): band labels and settings card headings. Band labels stay on one line and ellipsize.
- **Focus title** (600, 15px, 1.4): the focus tab's title, and the "Nothing to focus on" message that takes its place when there is no focus tab.
- **Body** (400, 14px, 1.4): tab titles, buttons, fields and the base of every page.
- **Subtitle** (400, 13px): band subtitles ("Urgent & Important"). The popup's current-tab line uses this size at 600.
- **Meta** (400, 12.5px): hostnames after tab titles, and the key-bar legend.
- **Label** (600, 12px): the Focus mark, chip digits and jump labels. The same 12px size serves, at lighter weights, for the window badge, popup subtitles and settings table headings (500).
- **Key numeral** (700, 14px, line-height 1): the digit on a dashboard key tab. The popup's compact key tab uses 12px.
- **Count** (700, 13px, line-height 1): the count pill on a band. The popup's uses 12px.
- **Keycap** (600, 11px, line-height 1): every keycap legend.

### Named Rules
**The Ordinary Weight Rule.** Words stop at 600. Weight 700 belongs only to numerals on group colour: key tabs, counts and numbered badges. A band label gets its presence from the band, not from a heavier weight.

**The No Display Rule.** Nothing is set above the 22px settings title. The dashboard has no page header, and nothing on it is larger than the 16px band label.

**The Any Label Rule.** Quadrant labels are user text: any length, any characters, with emoji or without. Labels hold one line and ellipsize. Subtitles and hostnames give way first: they shrink before the label or title does, and a band's subtitle wraps onto its own line in narrow windows. The emoji in the default labels are label content, not part of the type system.

## Layout

**Dashboard.** At desktop sizes the page is exactly one viewport: a grid of the board (filling the height) over the key bar, and the page itself never scrolls. The board is a 2×2 of equal tracks with a 16px row gap, a 24px column gap, a 20px top inset and 40px side gutters. Every quadrant leaves 22px clear above it for its key tab. Lists scroll inside their quadrants.

- **Inbox:** hidden by default. When opened it becomes a third column (minimum 260px, maximum 22rem) spanning both rows.
- **Expanded quadrant:** fills the board on its own, and the other three are hidden. An open Inbox keeps its column.
- **Key bar:** a footer at least 64px tall with 40px gutters. The key legend sits bottom-left, the status line is pushed right, and the "Inbox · N to sort" toggle sits bottom-right. While a search is typed, the search line fills the space of the legend, All keys and the status line (see Search Line).
- **Key list:** a fixed popover anchored above the key bar at the left gutter, min(30rem, 100vw − 80px) wide.

**Narrow windows (≤760px).** One column. The page scrolls, each section is at least 220px tall, the gutters drop to 16px and the legend hides. Each band wraps, so its subtitle takes a full line under the label.

**Narrow lists (container ≤440px).** Hostnames hide, and the cursor row's actions wrap under its title. This uses container queries, which need Chrome 105 or later. Chrome 104 keeps the hostnames and still ellipsizes the titles.

**Touch (`hover: none`).** Rows reserve 186px at their end for actions that are always visible.

**Popup.** A fixed 320px width. The tab title on top, then a 2×2 of compact dividers (28px row gap to clear the key tabs, 10px column gap, 12px inset), a full-width Remove button, and a footer with status on the left and links on the right.

**Settings.** One centred column, 680px at most, padded 32px / 24px / 48px. Cards are stacked 16px apart: quadrant labels, jump keys, then keyboard shortcuts. A label field is a 210px label beside its input, and becomes a single column at 560px and below.

**Rhythm.** Spacing steps through 4, 6, 8, 10, 12, 16, 20, 24 and 40px (the spacing tokens). The 6px list inset and the 10px gap inside a row are what make the rows feel like the tab strip.

### Named Rules
**The One Viewport Rule.** At desktop sizes the dashboard fits the window: the matrix flexes, and long lists scroll inside their own quadrant rather than pushing the page.

**The Chrome 104 Rule.** Layout and colour use only what Chrome 104 supports: no `:has()` and no `color-mix()`. Each section's colours come from custom properties (`--c`, `--on-c`, `--tint`) set by its quadrant-key selector. Container queries and view transitions are enhancement only, never required.

## Elevation & Depth

Nearly flat. Surfaces sit on the page grey, separated by a 1px hairline and a faint 1px ambient shadow. State changes depth by tone (hover and press greys) or by a ring, never by lifting. One floating layer, the key list, is lifted. Keycaps get their depth from a thicker bottom border, not from a shadow.

### Shadow Vocabulary
- **Resting** (`box-shadow: 0 1px 2px rgba(60, 64, 67, 0.08)`; dark `0 1px 2px rgba(0, 0, 0, 0.3)`): quadrant cards, settings cards, a hovered popup quadrant, the hovered Save button.
- **Lift** (`box-shadow: 0 4px 16px rgba(60, 64, 67, 0.16)`; dark `0 4px 16px rgba(0, 0, 0, 0.45)`): the key list popover only.
- **Cursor ring** (`box-shadow: inset 0 0 0 2px` in `ring`): the keyboard cursor, drawn round the whole row while the page has the keys.
- **Current ring** (`box-shadow: inset 0 0 0 1px` in the group colour): the popup's current quadrant. With its border, it makes a 2px edge in the group colour.
- **Focus outline** (`outline: 2px solid` in `ring`, offset 2px): every focusable element. On a band it switches to `currentColor` so it shows on any group colour.

### Named Rules
**The One Lift Rule.** Only a layer that floats over the page (the key list) is lifted. Everything resting on the page uses the resting shadow.

**The Keycap Bevel Rule.** A keycap's 2px bottom border is its only depth, and it is the only offset edge in the system.

## Shapes

Corners are gentle and nest by size: 12px cards, 10px key tabs and the Focus mark, 8px rows and controls, 6px chips and badges, 4px keycaps. Count pills (22px tall, 11px radius) and the settings buttons (36px tall, 18px radius) are full pills. The popup is one step tighter: a 10px card under an 8px key tab. Borders are 1px hairlines. On a band, outlined controls (Close all, Cancel, band keycaps) take a `currentColor` border so they work on every group colour.

### Named Rules
**The Key Tab Rule.** A section that has a key has a square top-left corner, and its key tab rises from that corner. The tab has rounded top corners and a square foot, is the band's colour, and overlaps the band by 1px so the two read as one shape. The band itself rounds only its top-right corner. A section without a key (the Inbox) has no tab and rounds all four corners.

## Components

### Buttons
- **Shape:** gently rounded controls (8px). The settings actions are full pills (18px).
- **Band buttons** (expand, Close all, Cancel): transparent ghosts 30px tall in the band's on-colour. Hover lays Band Shade over the band. Close all and Cancel carry a `currentColor` outline. Disabled is 55% opacity, with no hover.
- **Close confirmation:** a surface-coloured button on the band with Alert Red text at 600, shown only after Close all has turned into "Close N tabs?". It is the one danger-styled button. The confirmation happens inside the band, never in a dialog.
- **Key bar buttons:** the Inbox toggle is a 34px surface chip with a hairline, reading "Inbox · N to sort" and ending in an I keycap. While the Inbox is open it fills with Press Grey. "All keys ?" is a quiet text button that fills with Hover Grey. "Use the keys here" is a link-blue surface button that appears only while the page doesn't have keyboard focus, and it replaces the legend.
- **Settings:** Save is the one filled button (Chrome Action Blue, 36px pill). Reset and Change shortcuts are surface pills with link-blue text.
- **Popup:** a full-width 36px Remove button with a 0 keycap, plus link-blue text buttons (Dashboard, Settings) 30px tall that fill with Hover Grey on hover.
- **Motion:** background and opacity change over 150ms on `cubic-bezier(0.2, 0, 0, 1)`.

### Chips
- **Style:** quadrant chips are 26px squares (6px radius) on the surface, with a hairline and a muted 1–4 digit at 12px/600. They match the 1–4 keys.
- **State:** on hover the border takes the quadrant's colour and the digit turns to ink. Pressed (`aria-pressed`, the tab's current quadrant) fills with the group colour and an on-colour digit, and pressing it again takes the tab out.

### Cards / Containers
- **Corner Style:** 12px. A quadrant card squares its top-left corner for the key tab.
- **Background:** the card surface, on the page grey.
- **Shadow Strategy:** resting shadow. Only the key list uses lift (see Elevation & Depth).
- **Border:** 1px hairline.
- **Internal Padding:** quadrant lists are inset 6px. Settings cards are padded 20px / 24px / 24px. The key list is padded 16px / 20px and rises 6px into place over 180ms.

### Inputs / Fields
- **Style:** 36px tall, 8px radius, hairline border, on the surface in ink. The placeholder shows the default label in muted grey.
- **Focus:** the border and a 1px outline (no offset) turn ring blue. On hover the border darkens to muted.
- **Label badge:** each label field opens with a 28×22 badge (6px radius) in its quadrant colour, carrying the quadrant's bold numeral. The jump keys field has no badge.
- **Error:** status text beside the actions turns Alert Red.

### Navigation
The dashboard has no navigation bar. Its chrome is the key bar: the legend (J K move, F jump, / search, 1–4 file, ↵ open, X close), All keys, the status line and the Inbox toggle, in muted 12.5px. The popup's footer holds the status line and the Dashboard and Settings links. The settings page is one column with no navigation.

### Quadrant Divider (signature)
The band is at least 52px tall, inset 16px left and 10px right, with a 12px gap. In order it holds the label (title), the subtitle (13px, gives way first), the count pill pushed to the end (an inverted pill: on-colour ground, group-colour bold numerals, 22px tall), any bulk controls, and the expand button (a 16px expand or collapse icon plus a ⇧N keycap). The key tab is at least 52px wide and 23px tall and carries the key numeral. The card below is a plain list.

### Tab Row (signature)
- **Rest:** 44px tall with an 8px radius, a 12px inline inset and a 10px gap. It opens with the page's favicon: 16px, drawn from a 32px image in Chrome's favicon cache, so the icons form one column down the quadrant. An icon that can't load leaves its space blank so titles stay in line. Then come the title (body, ellipsis, underlined on hover) and the hostname (meta, muted, gives way first). A window badge (12px, hairline, 6px radius) appears only when more than one window is open.
- **Hover:** Hover Grey.
- **Actions:** a ↵ hint (cursor row only), chips 1–4 and a 28px close button with an 18px X. They overlay the end of the row, fading in through a 20px gradient into the row's own colour, so they take no room from titles. On the cursor's row they take their own room instead.
- **Keyboard cursor:** a 2px inset ring round the whole row.
- **Keys asleep:** while the page doesn't have keyboard focus, the cursor ring and actions are hidden except under the pointer.
- **Focus row:** the first Do Now tab (or the first Schedule tab), marked in place at the top of its quadrant. It has the group tint, a 52px height, a Focus mark (a group-colour pill, 12px/600) after the favicon, and the focus title. It is never lifted into a hero.

### Jump Label
While jumping (F), each row in view carries a jump label: a keycap laid over its favicon, its left edge 6px into the row, so titles never move. It is at least 22px square with 4px side padding, a ring-blue hairline and a link-blue 12px/600 legend of one or two keys in capitals, because it marks where the keyboard cursor can go. Once the first key of a two-key label is typed, labels that don't begin with it disappear and the typed key turns muted. Rows out of view get no label. The status line says what to do: "Type a label to jump to its tab · Esc cancels".

### Search Line
Pressing / hands the key bar to the search, as Vim's / prompt takes its last line: the search line replaces the legend and All keys, the status line steps aside, and the Inbox toggle stays. The line fills the free width as a 36px surface field with a hairline and an 8px radius. It opens with a / keycap as its prompt, holds a borderless 14px ink input with the muted placeholder "Search tabs by title or site", and ends in a muted live count ("3 matches", "1 match", "No matches"). While it has the focus, its border and a 1px outline turn ring blue, as a settings field's do. Matching rows keep their places and the rest are hidden; counts show matches, and a section with none says "No matches.". The letters a search matched turn link blue at the text's own weight, with no background. Enter or a click elsewhere gives the bar back to the legend, and a link-blue 500 marker such as "/deck · 3" sits before the status line until Esc clears the search.

### Keycap (signature)
A keycap is at least 20px square with 5px side padding. It has a hairline border with a 2px bottom edge and a 4px radius, sits on the surface, and carries a muted 11px/600 legend. On a band it becomes a 1px `currentColor` outline on a transparent ground, in the band's on-colour. Keycaps appear wherever a key does something: the legend, the expand button (⇧1–⇧4), the Inbox toggle (I), All keys (?), empty-state hints ("Press 2 on a tab to file it here"), the popup's shortcut caps (Alt+Shift+N), the settings shortcut table (22px tall, 12px), jump labels (see Jump Label) and the search line's / prompt. Keycap legends such as ↵, ⇧ and ? are key names, not icons.

### Popup Quadrant
A compact divider that is itself the button. It is a 10px card with a square top-left corner, a 19px key tab, and a 34px band holding the label (one line, ellipsized, padded clear of the count pill at top-right). Under the band sit the muted subtitle and the shortcut keycap. On hover the border takes the group colour, with the resting shadow. The current quadrant gets the group tint, a 2px group-colour edge and an ink check mark bottom-right, and its subtitle and shortcut switch to `muted-on-tint`. On a page that can't be filed, all four are disabled like the Remove button: half opacity, no hover, and the status line says why.

### Icons
Icons are authored inline SVG on a 24-unit grid: 2px round-capped strokes in `currentColor`, 18px by default and 16px in the expand button. There are three: close (X), expand and collapse (diagonal arrows), and the popup's check mark (a 3px-stroke SVG mask).

### Motion
State transitions take 150ms. The key list rises over 180ms. Expanding a quadrant or toggling the Inbox runs a 180ms view transition where Chrome supports it. Under `prefers-reduced-motion`, every animation and transition is off.

## Do's and Don'ts

### Do:
- **Do** take every quadrant colour from the group tokens (`do`, `schedule`, `delegate`, `eliminate`) and pair it with its own `on-` colour, in both schemes.
- **Do** open every quadrant section with a full band and, when the quadrant has a key, a key tab rising from a square top-left corner.
- **Do** put a keycap beside every action a key performs; on a band, switch the keycap to a `currentColor` outline.
- **Do** mark the focus tab in place with its quadrant's tint, a Focus mark and the 15px/600 focus title.
- **Do** set secondary text on a tint in `muted-on-tint`.
- **Do** keep weights ordinary: 400 for body, 500–600 for headings and labels, 700 only for numerals on group colour.
- **Do** keep labels, titles and hostnames to one ellipsized line, and let subtitles and hostnames give way first.
- **Do** define every new colour for both light and dark, and let `prefers-color-scheme` switch them.
- **Do** stay within Chrome 104 CSS, and set per-quadrant colour through `--c`, `--on-c` and `--tint`; use container queries and view transitions as enhancement only.
- **Do** draw icons as inline SVG strokes in `currentColor` (2px, round caps, 24-unit grid).

### Don't:
- **Don't** re-hue, lighten or brand-swap a group colour; the extension has to match the tab strip.
- **Don't** signal a quadrant with a coloured dot, a side stripe on a card or row, or four identical grey cards.
- **Don't** add a page header or a display tier to the dashboard; the dividers are the page.
- **Don't** set a heading heavier than 600 to give it presence; the band gives it presence.
- **Don't** lift a resting surface; the key list is the only element with lift.
- **Don't** use hard offset shadows; the keycap's 2px bottom border is the only offset edge.
- **Don't** use glyph characters or emoji as icons, or treat the emoji in the default labels as design elements; a label may have none.
- **Don't** put a small label above a heading as a kicker, or fill text with a gradient.
- **Don't** confuse Chrome Action Blue (`primary`, `link`, `ring`) with Schedule Blue; one is the interface, the other is a quadrant.
