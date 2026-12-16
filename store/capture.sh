#!/bin/sh
# capture.sh NAME URL WIDTH HEIGHT [light|dark] [SCALE]
# Renders URL as an image of exactly WIDTH x HEIGHT pixels in headless Chrome,
# then re-encodes it as a 24-bit PNG with no alpha channel, as the Chrome Web
# Store requires. SCALE below 1 lays the page out in a larger CSS viewport
# (WIDTH/SCALE x HEIGHT/SCALE) and renders it at that device scale. Motion is
# off: headless virtual time doesn't run CSS transitions.
set -eu
name=$1 url=$2 width=$3 height=$4 scheme=${5:-light} scale=${6:-1}
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$here/images"
profile=$(mktemp -d)
raw="$profile/raw.png"
case "$scheme" in
  dark) blink=preferredColorScheme=0 ;;
  *) blink=preferredColorScheme=1 ;;
esac
"$chrome" --headless=new --disable-gpu --hide-scrollbars --no-first-run \
  --user-data-dir="$profile" --force-device-scale-factor="$scale" --force-prefers-reduced-motion \
  --window-size="$(awk "BEGIN { printf \"%d,%d\", $width / $scale + 0.5, $height / $scale + 0.5 }")" --blink-settings="$blink" \
  --virtual-time-budget=6000 --screenshot="$raw" "$url" >/dev/null 2>&1
raw_size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$raw")
[ "$raw_size" = "${width}x${height}" ] || { echo "$name: rendered $raw_size, expected ${width}x${height}" >&2; exit 1; }
ffmpeg -loglevel error -y -i "$raw" -pix_fmt rgb24 "$here/images/$name.png"
rm -rf "$profile"
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,pix_fmt -of csv=p=0 "$here/images/$name.png" | sed "s|^|images/$name.png: |"
