#!/bin/sh
# Renders every Chrome Web Store image into images/. Needs the asset server:
#   node server.mjs 54700
set -eu
cd "$(dirname "$0")"
base=${BASE:-http://127.0.0.1:54700}
node build.mjs >/dev/null
rm -f images/*.png
j() { printf 'j,%.0s' $(seq 1 "$1"); }   # the cursor moves down one row per J

# Screenshots, 1280x800. The dashboard is laid out in a 1440x900 window.
./capture.sh screenshot-1-dashboard "$base/harness/dashboard.html" 1280 800 light 0.888889
./capture.sh screenshot-2-inbox-dark "$base/harness/dashboard.html?keys=i,$(j 18)" 1280 800 dark 0.888889
./capture.sh screenshot-3-popup "$base/shots/popup.html" 1280 800 light
./capture.sh screenshot-4-keys-dark "$base/harness/dashboard.html?keys=$(j 14)%3F" 1280 800 dark 0.888889
./capture.sh screenshot-5-settings "$base/harness/options.html" 1280 800 light 0.65

# Promo tiles.
./capture.sh promo-small-440x280 "$base/tiles/small.html" 440 280
./capture.sh promo-marquee-1400x560 "$base/tiles/marquee.html" 1400 560
