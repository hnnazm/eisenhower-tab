# Eisenhower Tab Matrix

A Chrome extension that sorts your tabs into the Eisenhower Matrix (Do Now, Schedule, Delegate and Eliminate) using Chrome's own tab groups.

- File the current tab from the toolbar popup, a right-click menu or a keyboard shortcut.
- Every new tab opens the dashboard: every tab in every window, by quadrant, with the one to work on marked as Focus. It is built to be driven from the keyboard; press ? to see every key.
- The quadrants are ordinary tab groups, and the extension makes no network requests. Custom quadrant names and jump keys are saved in Chrome's synced storage. When Chrome restores your groups without their names, after a restart or Ctrl+Shift+T, the extension names them again from fingerprints of up to 500 recent pages in your quadrants, kept only on this device.

[CHANGELOG.md](CHANGELOG.md) lists everything in each release.

## Install

Requires Chrome 104 or later.

1. Download `eisenhower-tab-matrix-<version>.zip` from this repository's Releases page and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the unzipped folder.

The default shortcuts are Alt+Shift+1–3 to file a tab into Do Now, Schedule or Delegate, and Alt+Shift+0 to open the dashboard. You can change them at `chrome://extensions/shortcuts`.

## Develop

The extension is plain ES modules in `extension/`, with no build step. Load that folder unpacked to try your changes.

You need Node 24, or 22.22 and later, for the tests:

```sh
npm ci
npm test              # node --test with jsdom
npm run package       # writes dist/release/eisenhower-tab-matrix-<version>.zip
```

The package holds the committed `extension/` folder plus `LICENSE`, ready for the Chrome Web Store. Commit your changes before packaging.

## Release

1. Raise `version` in `extension/manifest.json`.
2. Add a `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`; it becomes the release notes.
3. Merge to `main`, then tag that commit `vX.Y.Z` and push the tag.

CI runs the tests on every push to `main` and on pull requests. A version tag also builds the zip and publishes a release with it attached. The release fails if the tag doesn't match the manifest version or the changelog has no notes for it. Uploading the zip to the Chrome Web Store is done by hand, along with the listing's images and Privacy tab answers in [`store/`](store/README.md).

## License

[MIT](LICENSE)
