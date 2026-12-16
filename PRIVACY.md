# Privacy policy

Eisenhower Tab Matrix is a Chrome extension that sorts your open tabs into the four quadrants of the Eisenhower Matrix using Chrome's tab groups. This policy covers what it reads, stores and shares.

Last updated: 16 December 2026

## What the extension reads

- The titles and addresses (URLs) of your open tabs, and their site icons from Chrome's favicon cache, to list your tabs on the dashboard and to show the current tab in the popup.
- The tab groups in your windows, to find and update the four quadrant groups.

This happens only in your browser. The only record it keeps of your pages is the list of filed pages described below.

## What the extension stores

- Your custom quadrant labels and the dashboard's jump keys, if you set any in Settings. They are saved with Chrome's storage sync, so when Chrome sync is on they follow your Chrome profile to your other devices. That sync is run by Google under Google's own privacy policy; the developer has no access to it. To delete them, use the Reset buttons in Settings.
- A list of up to 500 recent pages that were in your quadrants, each with its quadrant: pages you filed, pages you went on to open in a filed tab, and tabs you dragged into a quadrant's group. Chrome brings your quadrant groups back without their names after a restart or Ctrl+Shift+T, and the extension uses this list to name them again. Each page is kept as a fingerprint: a one-way SHA-256 hash of its address. The address can't be read back from a fingerprint, though someone who already knows an address could check whether it is in the list. The list is kept in Chrome's local storage on this device and is never synced. Taking a tab out of its quadrant removes the page it shows, older pages drop off as newer ones are added, and removing the extension deletes the list.

## What the extension shares

Nothing. The extension makes no network requests. It has no analytics, tracking, ads or accounts. No data is sent to the developer or to anyone else, and none is sold or transferred.

The use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Source code

The extension is open source under the MIT License: https://vcs.rwx.my/hnnazm/eisenhower-tab

## Contact

Questions about this policy: https://vcs.rwx.my/hnnazm/eisenhower-tab/issues
