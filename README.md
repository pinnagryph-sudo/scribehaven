# Scribehaven

A place to write, alone or with someone. Stories, characters, their worlds, mood music and chat in one app.
The name stands in `src/name.js`. Change it there and build again.

## Put it online
The app lives at https://pinnagryph-sudo.github.io/scribehaven/ on GitHub Pages. Every push to `main` builds it and puts it there (`.github/workflows/pages.yml`), which takes a few minutes. The website, the app on a phone, the Windows app and the single phone file then find the new version by themselves.

One time only, after the first push: on GitHub open Settings, Pages, and choose "GitHub Actions" under Source. Then run the workflow once more under Actions.

For a new version: raise `version` in `package.json` and `desktop/package.json`, then push.

The address stands in `desktop/update.cjs`. If the repository gets another name or owner, change it there.

## Work on it
```
npm install
npm run dev        the app at localhost:5173
npm run build      the finished website, in dist/
npm test           two writers in two browsers, a phone, prompts, watching a video together, and the video at any size or in its own window (needs `npm run build` first, and Playwright)
```

## How it works
- `src/net.js` connects the browsers to each other. It started as the rooms of Duet. A free public service (PeerJS) introduces them, after that they talk directly.
- A space is one Yjs document (`src/store.js`). Yjs merges what people type at the same time, also after somebody was offline.
- Everything is kept in the browser's own storage. Photos and sounds are kept once per device and fetched from the others when needed.
- `src/editor.js` is the page, `src/files.js` makes the downloads, `src/bring.js` reads files, `src/music.js` plays, `src/views/` are the screens.

- Prompts, world ideas and the glossary come from Scriptorium. `node tools/from-scriptorium.mjs Scriptorium.html` takes them out of it again after you change it there. Its lessons, passages and typing course stay out.
- `src/scriptorium.js` reads a Scriptorium backup (.json): projects, drafts, characters, world and pictures.
- Room names, storage and backups still use the earlier name "duology" inside, so nothing made with it is lost. Backups end in `.haven`, and `.duology` ones still open.

## Good to know
- Nothing sits on a server. Changes and nudges travel while both have the app open. Whatever was missed arrives the next time both are there.
- Clearing the browser's data clears the stories too. Download a backup now and then, under Settings.
- Whoever has an invitation link can read and change that space.
- “Share a copy” copies something from a private desk into a shared space (`src/views/give.js`). The original stays private and the two are not kept the same.
- Strict networks, such as some at schools and offices, can block direct connections. The stories stay safe, and catch up on another network.
- PDF and old `.doc` files can be made, but not brought in. Word (`.docx`), EPUB, text, Markdown and web pages can.

## Phones

`src/phone.js` handles the keyboard (bars make room while you type), the back button (closes what is open, then the desk) and installing. `public/sw.js` keeps the app for offline use; the build fills in its list of files.

## Mailbox

GitHub Pages only hands out files. `server/worker.js` is the small server next to it: it keeps changes for whoever isn't online and sends nudges to a closed app. It runs on Cloudflare (a Worker with a D1 database).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pinnagryph-sudo/scribehaven/tree/main/server)

The button sets it up. Afterwards put its address into `BOX` in `src/mailbox.js` and push. It makes its own tables and its own key for notifications. Everything is locked on the device with a key made from the invitation code (`src/seal.js`), so the server only holds text it can't read. Where there is no mailbox, the app works without it: nudges then only show up while the app is open, also in the background. `src/mailbox.js` is the app's side: it leaves changes a few seconds after typing, looks for new ones every 25 seconds (every 2 minutes while the two are connected directly), and packs many small changes into one copy. Photos up to 12 MB go through it, sound files don't.

## Windows

`desktop/` puts the same files in a window of their own (Electron). `desktop/make.sh` builds `desktop/out/Scribehaven-Setup.exe`. It isn't signed. The address of the website, for invitations and the mailbox, comes from the first link somebody joins with or from the settings.

Updates: see "Put it online". Browsers and the Windows app both find them on the website (`version.json`). The installer that the website offers is `Scribehaven-Windows.zip` in the release "windows". `.github/workflows/windows.yml` makes it again when something in `desktop/` changes, tries it on a real Windows with Defender (`tests/windows.ps1`), and only then replaces it. The installer must never download or run anything while it installs, because virus scanners take that for malware. The files inside update themselves. The address the Windows app looks at stands in `desktop/update.cjs`; raise `SHELL` there when `desktop/main.cjs`, `preload.cjs` or Electron changes in a way the page needs, and people are asked to run the installer once. Test: `node tests/update.mjs web` and `xvfb-run -a node tests/update.mjs desktop`.
