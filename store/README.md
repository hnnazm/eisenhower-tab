# Chrome Web Store assets

What the Chrome Web Store listing needs besides the zip: the screenshots and promo tiles in `images/`, with the pages they are rendered from, and the answers for the Developer Dashboard's Privacy tab in [`privacy-practices.md`](privacy-practices.md).

## Render the images

You need Google Chrome in `/Applications` and ffmpeg.

```sh
node store/server.mjs 54700 &   # serves the pages below on 127.0.0.1
store/render.sh                 # rewrites every image in store/images/
```

The screenshots show the real pages from `extension/`, running on the fake Chrome API from `tests/fake-chrome.js` with a fixed set of fictional tabs from `site/harness/setup.js`. `render.sh` first runs `build.mjs`, which wraps each extension page for the harness; git ignores the pages it writes. The popup shot (`site/shots/popup.html`) and the promo tiles (`site/tiles/`) are pages of their own.

Every image is a 24-bit PNG with no alpha channel, at the sizes the store asks for: screenshots 1280×800, the small tile 440×280 and the marquee 1400×560. Chrome versions can render a page slightly differently, so commit the images you upload.
