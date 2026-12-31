#!/bin/sh
# Builds the Windows installer on Linux: the app, the window around it, then the installer. Needs `npm i` in both folders and makensis (apt-get install nsis).
set -e
cd "$(dirname "$0")"
(cd .. && npx vite build >/dev/null)
rm -rf app out/win-unpacked && cp -r ../dist app && rm -f app/_headers app/sw.js app/phone.txt app/Scribehaven-Windows.zip
npx electron-builder --win dir --x64 --publish never
rm -f out/win-unpacked/resources/app-update.yml
makensis -V2 -DVERSION=$(node -p "require('./package.json').version") installer.nsi
cd out && rm -f Scribehaven-Windows.zip && zip -q Scribehaven-Windows.zip Scribehaven-Setup.exe
