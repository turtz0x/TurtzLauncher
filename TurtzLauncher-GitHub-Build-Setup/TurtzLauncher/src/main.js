const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("node:path");
const fs = require("node:fs/promises");

const dataDir = () => path.join(app.getPath("userData"), "turtz");
const stateFile = () => path.join(dataDir(), "state.json");

async function readState() {
  try { return JSON.parse(await fs.readFile(stateFile(), "utf8")); }
  catch { return { profiles: [{ id: "default", name: "Player", type: "offline" }], modules: {}, instances: [] }; }
}
async function writeState(state) {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(stateFile(), JSON.stringify(state, null, 2));
  return state;
}
async function requestJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "TurtzLauncher/0.1" } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

let mainWindow;
function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("updater:status", payload);
}
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.on("checking-for-update", () => sendUpdateStatus({ state: "checking", message: "Checking for updates…" }));
autoUpdater.on("update-available", info => sendUpdateStatus({ state: "available", message: `Update ${info.version} found. Downloading…`, version: info.version }));
autoUpdater.on("download-progress", p => sendUpdateStatus({ state: "downloading", message: `Downloading update: ${Math.round(p.percent)}%`, percent: p.percent }));
autoUpdater.on("update-downloaded", info => sendUpdateStatus({ state: "downloaded", message: `Version ${info.version} is ready to install.`, version: info.version }));
autoUpdater.on("update-not-available", () => sendUpdateStatus({ state: "latest", message: "Turtz Launcher is up to date." }));
autoUpdater.on("error", err => sendUpdateStatus({ state: "error", message: `Updater: ${err.message}` }));

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 650,
    backgroundColor: "#0b0d12",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  mainWindow = win;
  win.loadFile(path.join(__dirname, "index.html"));
}
app.whenReady().then(() => {
  ipcMain.handle("state:get", readState);
  ipcMain.handle("updater:check", async () => {
    if (!app.isPackaged) return { state: "dev", message: "Updates are checked in installed builds." };
    try { await autoUpdater.checkForUpdates(); return { state: "checking", message: "Checking for updates…" }; }
    catch (err) { return { state: "error", message: err.message }; }
  });
  ipcMain.handle("updater:install", () => { if (app.isPackaged) autoUpdater.quitAndInstall(); });
  ipcMain.handle("state:save", (_e, state) => writeState(state));
  ipcMain.handle("minecraft:versions", async () => {
    const manifest = await requestJson("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json");
    return manifest;
  });
  ipcMain.handle("modrinth:search", async (_e, query, type = "mod") => {
    const params = new URLSearchParams({ query, facets: JSON.stringify([[`project_type:${type}`]]), limit: "30" });
    return requestJson(`https://api.modrinth.com/v2/search?${params}`);
  });
  ipcMain.handle("app:openExternal", async (_e, url) => {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("Only web links are allowed");
    await shell.openExternal(url);
  });
  ipcMain.handle("app:openData", async () => {
    await fs.mkdir(dataDir(), { recursive: true });
    await shell.openPath(dataDir());
  });
  createWindow();
  if (app.isPackaged) {
    // Give the renderer time to subscribe before reporting updater events.
    setTimeout(() => autoUpdater.checkForUpdates().catch(err => sendUpdateStatus({ state: "error", message: err.message })), 5000);
  }
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
