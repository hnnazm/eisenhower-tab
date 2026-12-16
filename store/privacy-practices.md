# Chrome Web Store: Privacy practices

Answers for the **Privacy** tab of the Developer Dashboard, for Eisenhower Tab Matrix 1.1.0.

Each answer was checked against the code. The extension makes no network requests and loads no remote code. It stores the user's quadrant labels and jump keys in `chrome.storage.sync`, and a list of up to 500 SHA-256 fingerprints of filed pages' URLs in `chrome.storage.local`. Every text field is under the 1,000-character limit.

## Single purpose

**Single purpose description**

```text
Eisenhower Tab Matrix sorts the user's open tabs by priority into the four quadrants of the Eisenhower Matrix: Do Now, Schedule, Delegate and Eliminate. Each quadrant is a native Chrome tab group. The user files the tab they are on from the toolbar popup, the right-click menu or a keyboard shortcut, and reviews all open tabs by quadrant on a dashboard, which is also the new tab page. From the dashboard, tabs can be moved between quadrants, switched to or closed.
```

## Permission justification

**tabs justification**

```text
The extension reads the title and URL of the user's open tabs to list them on its dashboard, grouped by quadrant and labelled with each tab's site name, and to search them there. The popup reads the active tab's title so the user can see which tab they are filing. The tabs API also adds tabs to and removes them from quadrant groups, switches to a tab the user picks on the dashboard, closes tabs the user closes there, and finds a dashboard that is already open so it isn't opened twice. Chrome brings quadrant groups back unnamed after a restart or Ctrl+Shift+T, so the extension reads the URLs of a restored group's tabs to tell which quadrant it belongs to. For that it keeps a one-way SHA-256 fingerprint of each filed page's URL, on the device only. Titles and URLs themselves are never stored, and nothing is sent anywhere.
```

**tabGroups justification**

```text
Each Eisenhower quadrant is a native Chrome tab group with its own name and colour: Do Now is red, Schedule blue, Delegate yellow and Eliminate grey. The extension creates a quadrant's group in a window the first time a tab is filed there and finds that group again by its name. It sets each group's title and colour, renames the quadrant groups when the user changes a label in Settings, and listens for group changes to keep the dashboard current. When Chrome restores a quadrant's group without its name after a restart or Ctrl+Shift+T, the extension gives the group its name and colour back. It never renames a group that already has a name.
```

**contextMenus justification**

```text
Adds a "Categorize this tab" item to the right-click menu of web pages and of the toolbar icon. It holds one entry per quadrant, using the user's own quadrant labels, plus "Remove from quadrant". This lets the user file the tab they are on without opening the popup.
```

**storage justification**

```text
Stores two things. In chrome.storage.sync, the settings the user chooses on the Settings page: the four quadrant labels and the dashboard's jump keys, so they follow the user's Chrome profile to their other devices. In chrome.storage.local, on this device only, a list of up to 500 recently filed pages, each with its quadrant. Chrome restores quadrant groups without their names after a restart or Ctrl+Shift+T, and the extension uses the list to name them again. Each page is kept as a one-way SHA-256 fingerprint of its URL, not the URL itself. Taking a tab out of its quadrant removes its page, older pages drop off, and the list is never synced or sent anywhere. No page titles or other browsing data are stored.
```

**favicon justification**

```text
Shows each tab's site icon next to its title on the dashboard so tabs are quick to recognise. Icons come from Chrome's own favicon cache through the extension's _favicon/ URL. The extension doesn't fetch icons from websites or from any icon service.
```

## Data usage

**What user data do you plan to collect from users now or in the future?**

| Checkbox | Tick? | Why |
|---|---|---|
| Personally identifiable information | No | The extension never asks for or reads names, emails or IDs. |
| Health information | No | |
| Financial and payment information | No | |
| Authentication information | No | |
| Personal communications | No | |
| Location | No | |
| **Web history** | **Yes** | The extension reads the titles and URLs of open tabs to show them on the dashboard, and keeps SHA-256 fingerprints of up to 500 filed pages' URLs on the device to name restored quadrant groups. |
| User activity | No | The dashboard reacts to its own shortcut keys and search only while it is the focused page. It doesn't record keys, clicks, searches or other activity. |
| Website content | No | It never reads page content. It uses only the title and site icon that Chrome gives every tab. |

Google's [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) says: "Extensions are required to disclose how they handle user data, even when data is processed or stored locally on a user's device and is not transmitted to external servers or third parties." That's why Web history is ticked even though nothing leaves the device.

**I certify that the following disclosures are true:** tick all three.

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

## Privacy policy

**Privacy policy URL**

```text
https://github.com/hnnazm/eisenhower-tab/blob/main/PRIVACY.md
```

The same FAQ requires a privacy policy from every extension that handles user data, including one that only uses Chrome Storage Sync. The URL shows [`PRIVACY.md`](../PRIVACY.md) as it is on GitHub's `main`, so push the release to GitHub before submitting it.

## If the form also asks about remote code

**Are you using remote code?** No, I am not using remote code. All of the extension's JavaScript is in the package. It loads no scripts from the network and uses no `eval` or `new Function`.
