#!/bin/sh
# Builds the Windows installer on Linux: the app, the window around it, then the installer. Needs `npm i` in both folders first.
set -e
cd "$(dirname "$0")"
(cd .. && npx vite build >/dev/null && node tools/single.mjs desktop/out/Scribehaven-phone.html)
rm -rf app out/win-unpacked && cp -r ../dist app && rm -f app/_headers app/sw.js app/phone.txt
npx electron-builder --win dir --x64 --publish never
rm -f out/win-unpacked/resources/app-update.yml
# makensis comes with electron-builder; it is fetched the first time an nsis target is built
N=$(find ~/.cache/electron-builder -path "*linux/makensis" | head -1)
export NSISDIR=$(dirname "$(dirname "$N")")
VER=$(node -p "require('./package.json').version") E=$(node -p "require('./node_modules/electron/package.json').version")
# the small installer downloads Electron on the PC and checks it against this sum
H=$(curl -sSfL "https://github.com/electron/electron/releases/download/v$E/SHASUMS256.txt" | grep "electron-v$E-win32-x64.zip" | cut -c1-64)
[ ${#H} = 64 ] && "$N" -V2 -DVERSION=$VER -DONLINE -DELECTRON=$E -DHASH=$H installer.nsi && (cd out && rm -f Scribehaven-Windows.zip && zip -q Scribehaven-Windows.zip Scribehaven-Setup-small.exe)
# the website, with the installer on it, for the day the window itself needs a new version
(cd ../dist && cp ../desktop/out/Scribehaven-Windows.zip . && rm -f ../scribehaven-website.zip && zip -qr ../scribehaven-website.zip . && rm Scribehaven-Windows.zip)
# the big one has everything inside: sh make.sh small skips it
[ "$1" = small ] || "$N" -V2 -DVERSION=$VER installer.nsi
