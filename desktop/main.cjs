/* Scribehaven in a window of its own. The app's files are inside; the page believes it is at http://localhost, because YouTube only plays on a page with an address. Nothing listens on the network. */
const { app, BrowserWindow, ipcMain, Menu, Tray, dialog, net, protocol, session, shell, nativeImage } = require("electron");
const path = require("node:path"), fs = require("node:fs"), { pathToFileURL } = require("node:url");
const HOME = "http://localhost/", ICON = path.join(__dirname, "icon.png");
if (process.env.HAVEN_DATA) app.setPath("userData", process.env.HAVEN_DATA);
app.setAppUserModelId("app.scribehaven.desktop");
if (!app.requestSingleInstanceLock()) app.quit();
let win = null, tray = null, quitting = false;
const note = path.join(app.getPath("userData"), "window.json");
let mem = {}; try { mem = JSON.parse(fs.readFileSync(note, "utf8")); } catch {}
const remember = (o) => { Object.assign(mem, o); try { fs.writeFileSync(note, JSON.stringify(mem)); } catch {} };
const up = require("./update.cjs").updater(mem, remember);
/* a new version that hasn't shown anything after half a minute doesn't work: the one before comes back */
let slow = 0; const wait = () => { clearTimeout(slow); slow = setTimeout(() => { if (win && up.fail()) win.webContents.reloadIgnoringCache(); }, +process.env.HAVEN_WAIT || 30000); };
const ours = (e) => e.sender === win?.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url.startsWith(HOME);
/* backups go into one folder in Documents. The page only gives a file name, and only files that look like a dated backup are written or cleared away */
const COPIES = path.join(process.env.HAVEN_DOCS || app.getPath("documents"), "Scribehaven Backups"), okCopy = (n) => typeof n === "string" && n.length < 130 && !/[\\/:*?"<>|\u0000-\u001f]/.test(n) && / \d{4}-\d\d-\d\d\.haven$/.test(n);
ipcMain.handle("haven-keep", async (e, o) => {
  if (!ours(e) || !okCopy(o?.name) || !(o.data instanceof Uint8Array) || !o.data.length) return { ok: false };
  const to = path.join(COPIES, o.name), tmp = to + ".part", f = fs.promises;
  try { await f.mkdir(COPIES, { recursive: true }); await f.writeFile(tmp, o.data); await f.rename(tmp, to); } catch { await f.rm(tmp, { force: true }).catch(() => {}); return { ok: false }; }
  for (const n of Array.isArray(o.drop) ? o.drop : []) if (okCopy(n) && n !== o.name) await f.rm(path.join(COPIES, n), { force: true }).catch(() => {});
  return { ok: true };
});
ipcMain.handle("haven", async (e, k) => {
  if (!ours(e)) return null;
  if (k === "folder") { fs.mkdirSync(COPIES, { recursive: true }); await shell.openPath(COPIES); }
  if (k === "alive") { clearTimeout(slow); up.alive(); }
  if (k === "show") show();
  if (k === "hidden") return !win.isVisible() || win.isMinimized();
  if (k === "check") return up.check();
  if (k === "get") return up.get((n) => { if (win) win.webContents.send("got", n); });
  if (k === "swap") { up.pick(); wait(); win.webContents.reloadIgnoringCache(); }
  if (k === "installer") shell.openExternal(require("./update.cjs").FROM + "Scribehaven-Windows.zip");
});
const show = () => { if (!win) return open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
const outside = (u) => { if (/^https?:\/\//.test(u) && !u.startsWith(HOME)) shell.openExternal(u); };

function open() {
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 380, minHeight: 480, ...mem.box, title: "Scribehaven", icon: ICON, show: !process.argv.includes("--quiet"), backgroundColor: "#c9b6ff", autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required" } });
  if (mem.max) win.maximize();
  /* the video may have a window of its own, which stays on top of the others */
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith(HOME + "pop.html#")) return { action: "allow", overrideBrowserWindowOptions: { width: 640, height: 372, useContentSize: true, minWidth: 240, minHeight: 160, alwaysOnTop: true, autoHideMenuBar: true, icon: ICON, backgroundColor: "#111111", title: "Scribehaven video" } }; outside(url); return { action: "deny" }; });
  win.webContents.on("did-create-window", (w) => { w.removeMenu(); w.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: "deny" }; }); w.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(HOME)) { e.preventDefault(); outside(url); } }); });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(HOME)) { e.preventDefault(); outside(url); } });
  /* right click: spelling, cut, copy and paste */
  win.webContents.on("context-menu", (_, p) => {
    const l = p.dictionarySuggestions.map((w) => ({ label: w, click: () => win.webContents.replaceMisspelling(w) }));
    if (p.misspelledWord) l.push({ label: "Add to dictionary", click: () => session.defaultSession.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: "separator" });
    if (p.isEditable) l.push({ role: "cut", enabled: p.editFlags.canCut }, { role: "copy", enabled: p.editFlags.canCopy }, { role: "paste", enabled: p.editFlags.canPaste }, { role: "selectAll" }); else if (p.selectionText) l.push({ role: "copy" });
    if (l.length) Menu.buildFromTemplate(l).popup();
  });
  win.on("close", (e) => {
    remember({ max: win.isMaximized(), box: win.getNormalBounds() });
    if (quitting || mem.stay === false || !tray) return;
    e.preventDefault(); win.hide();
    if (!mem.told) { remember({ told: true }); tray.displayBalloon?.({ title: "Scribehaven is still running", content: "That way nudges can reach you. To close it completely, right-click this icon.", icon: nativeImage.createFromPath(ICON) }); }
  });
  win.on("closed", () => { win = null; });
  wait(); win.loadURL(HOME);
}
const trayMenu = () => tray.setContextMenu(Menu.buildFromTemplate([
  { label: "Open Scribehaven", click: show },
  { label: "Keep running when I close the window", type: "checkbox", checked: mem.stay !== false, click: (i) => remember({ stay: i.checked }) },
  { label: "Start with Windows", type: "checkbox", checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked, args: ["--quiet"] }) },
  { type: "separator" }, { label: "Close completely", click: () => { quitting = true; app.quit(); } },
]));
app.on("second-instance", show);
app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => app.quit());
app.whenReady().then(() => {
  protocol.handle("http", (req) => {
    const u = new URL(req.url);
    if (u.host !== "localhost") return net.fetch(req, { bypassCustomProtocolHandlers: true });
    const f = path.normalize(path.join(up.files, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname)));
    if (!f.startsWith(up.files + path.sep) || !fs.existsSync(f)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(f).href);
  });
  const allowed = new Set(["notifications", "fullscreen", "clipboard-sanitized-write", "clipboard-read", "persistent-storage"]);
  session.defaultSession.setPermissionRequestHandler((wc, what, ok, d) => ok(allowed.has(what) && (what === "fullscreen" || (d.requestingUrl || "").startsWith(HOME))));
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "editMenu" }, { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { type: "separator" }, { role: "togglefullscreen" }, { role: "reload" }] }]));
  try { tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 })); tray.setToolTip("Scribehaven"); tray.on("click", show); trayMenu(); } catch {}
  open();
}).catch((e) => { dialog.showErrorBox("Scribehaven couldn't start", String(e?.message || e)); app.quit(); });
