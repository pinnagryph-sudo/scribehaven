const { contextBridge, ipcRenderer } = require("electron");
const ask = (k) => () => ipcRenderer.invoke("haven", k);
contextBridge.exposeInMainWorld("haven", { app: true, check: ask("check"), get: ask("get"), swap: ask("swap"), alive: ask("alive"), hidden: ask("hidden"), installer: ask("installer"), show: ask("show"), onGot: (f) => { ipcRenderer.on("got", (_, n) => f(n)); } });
