const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const { Client } = require("minecraft-launcher-core");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

const dataDir = () => path.join(app.getPath("userData"), "turtz");
const stateFile = () => path.join(dataDir(), "state.json");
const gameRoot = () => path.join(dataDir(), "minecraft");
const defaultState = () => ({
  profiles: [{ id: "default", name: "Player", type: "offline" }],
  activeProfileId: "default", modules: {}, instances: []
});
async function readState() {
  try {
    const state = JSON.parse(await fs.readFile(stateFile(), "utf8"));
    return { ...defaultState(), ...state, profiles: state.profiles || defaultState().profiles, instances: state.instances || [] };
  } catch { return defaultState(); }
}
async function writeState(state) {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(stateFile(), JSON.stringify(state, null, 2));
  return state;
}
async function requestJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "TurtzLauncher/0.3.0" } });
  if (!res.ok) throw new Error("Request failed (" + res.status + ")");
  return res.json();
}
function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}
function safePart(value) {
  const part = String(value || "").trim();
  const forbidden = ["<", ">", ":", '"', "/", "\\", "|", "?", "*"];
  if (!part || part === "." || part === ".." || forbidden.some(ch => part.includes(ch)) || [...part].some(ch => ch.charCodeAt(0) < 32)) {
    throw new Error("Invalid name.");
  }
  return part.slice(0, 48);
}
function offlineUuid(name) {
  const bytes = crypto.createHash("md5").update("OfflinePlayer:" + name, "utf8").digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x30;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return hex.slice(0,8) + "-" + hex.slice(8,12) + "-" + hex.slice(12,16) + "-" + hex.slice(16,20) + "-" + hex.slice(20);
}
function sendGameLog(text) { send("game:log", { text: String(text).slice(0, 3000) }); }

let mainWindow;
const activeGames = new Map();
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.on("checking-for-update", () => send("updater:status", { state: "checking", message: "Checking for updates…" }));
autoUpdater.on("update-available", info => send("updater:status", { state: "available", message: "Update " + info.version + " found. Downloading…", version: info.version }));
autoUpdater.on("download-progress", p => send("updater:status", { state: "downloading", message: "Downloading update: " + Math.round(p.percent) + "%", percent: p.percent }));
autoUpdater.on("update-downloaded", info => send("updater:status", { state: "downloaded", message: "Version " + info.version + " is ready to install.", version: info.version }));
autoUpdater.on("update-not-available", () => send("updater:status", { state: "latest", message: "Turtz Launcher is up to date." }));
autoUpdater.on("error", err => send("updater:status", { state: "error", message: "Updater: " + err.message }));

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 980, minHeight: 650,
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
  ipcMain.handle("state:save", (_e, state) => writeState(state));
  ipcMain.handle("updater:check", async () => {
    if (!app.isPackaged) return { state: "dev", message: "Updates are checked in installed builds." };
    try { await autoUpdater.checkForUpdates(); return { state: "checking", message: "Checking for updates…" }; }
    catch (err) { return { state: "error", message: err.message }; }
  });
  ipcMain.handle("updater:install", () => { if (app.isPackaged) autoUpdater.quitAndInstall(); });
  ipcMain.handle("minecraft:versions", async () => requestJson("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"));
  ipcMain.handle("modrinth:search", async (_e, query, type = "mod") => {
    const params = new URLSearchParams({ query, facets: JSON.stringify([["project_type:" + type]]), limit: "30", index: "relevance" });
    return requestJson("https://api.modrinth.com/v2/search?" + params);
  });
  ipcMain.handle("instances:create", async (_e, input) => {
    const name = safePart(input.name);
    const version = String(input.version || "").trim();
    const loader = String(input.loader || "Vanilla");
    if (!["Vanilla", "Fabric", "Forge", "NeoForge"].includes(loader)) throw new Error("Unsupported loader.");
    if (!version || version.length > 40) throw new Error("Choose a valid Minecraft version.");
    const id = crypto.randomUUID();
    const dir = path.join(gameRoot(), "instances", id);
    await fs.mkdir(dir, { recursive: true });
    const state = await readState();
    let launchVersionId = version;
    if (loader === "Fabric") {
      const installerList = await requestJson("https://meta.fabricmc.net/v2/versions/installer");
      const installer = installerList.find(item => item.stable) || installerList[0];
      const loaderList = await requestJson("https://meta.fabricmc.net/v2/versions/loader/" + encodeURIComponent(version));
      if (!installer || !loaderList.length) throw new Error("Fabric is not available for Minecraft " + version + ".");
      const fabricLoader = loaderList[0].loader.version;
      const cache = path.join(dataDir(), "cache");
      await fs.mkdir(cache, { recursive: true });
      const installerPath = path.join(cache, "fabric-installer-" + installer.version + ".jar");
      try { await fs.access(installerPath); } catch {
        const download = await fetch(installer.url);
        if (!download.ok) throw new Error("Could not download Fabric installer.");
        await fs.writeFile(installerPath, Buffer.from(await download.arrayBuffer()));
      }
      await new Promise((resolve, reject) => {
        const child = spawn("java", ["-jar", installerPath, "client", "-dir", dir, "-mcversion", version, "-loader", fabricLoader, "-noprofile"], { windowsHide: true });
        let stderr = "";
        child.stderr.on("data", chunk => { stderr += chunk.toString(); });
        child.on("error", err => reject(new Error("Java is required to install Fabric. Install Java and add it to PATH. " + err.message)));
        child.on("close", code => code === 0 ? resolve() : reject(new Error("Fabric installation failed: " + stderr.slice(-1200))));
      });
      launchVersionId = "fabric-loader-" + fabricLoader + "-" + version;
    }
    if (loader === "Forge" || loader === "NeoForge") {
      const forge = loader === "Forge";
      const metadataUrl = forge
        ? "https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml"
        : "https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml";
      const metadataResponse = await fetch(metadataUrl);
      if (!metadataResponse.ok) throw new Error(loader + " version metadata could not be downloaded.");
      const xml = await metadataResponse.text();
      const allVersions = [...xml.matchAll(/<version>([^<]+)<\\/version>/g)].map(match => match[1]);
      const mcParts = version.split(".");
      const neoPrefix = mcParts.length >= 3 ? mcParts[1] + "." + mcParts[2] : mcParts.slice(1).join(".");
      const candidates = allVersions.filter(item => forge
        ? item.startsWith(version + "-") && !/beta|alpha|rc/i.test(item)
        : item.startsWith(neoPrefix + ".") && !/beta|alpha|rc/i.test(item));
      const loaderVersion = candidates[candidates.length - 1];
      if (!loaderVersion) throw new Error(loader + " does not publish a compatible installer for Minecraft " + version + ".");
      const artifact = forge ? "forge-" + loaderVersion : "neoforge-" + loaderVersion;
      const base = forge ? "https://maven.minecraftforge.net/net/minecraftforge/forge/" : "https://maven.neoforged.net/releases/net/neoforged/neoforge/";
      const installerUrl = base + loaderVersion + "/" + artifact + "-installer.jar";
      const cache = path.join(dataDir(), "cache");
      await fs.mkdir(cache, { recursive: true });
      const installerPath = path.join(cache, artifact + "-installer.jar");
      try { await fs.access(installerPath); } catch {
        const download = await fetch(installerUrl);
        if (!download.ok) throw new Error(loader + " installer download failed (" + download.status + ").");
        const bytes = Buffer.from(await download.arrayBuffer());
        if (bytes.length < 100000 || bytes.length > 250 * 1024 * 1024) throw new Error(loader + " installer download was invalid.");
        await fs.writeFile(installerPath, bytes);
      }
      await new Promise((resolve, reject) => {
        const child = spawn("java", ["-jar", installerPath, "--installClient", dir], { windowsHide: true });
        let output = "";
        child.stdout.on("data", chunk => { output += chunk.toString(); });
        child.stderr.on("data", chunk => { output += chunk.toString(); });
        child.on("error", err => reject(new Error("Java is required to install " + loader + ". Install Java and add it to PATH. " + err.message)));
        child.on("close", code => code === 0 ? resolve() : reject(new Error(loader + " installation failed: " + output.slice(-1600))));
      });
      const versionRoot = path.join(dir, "versions");
      const installed = await fs.readdir(versionRoot, { withFileTypes: true }).catch(() => []);
      const marker = forge ? "-forge-" : "-neoforge-";
      const profile = installed.find(item => item.isDirectory() && item.name.includes(marker + loaderVersion));
      if (!profile) throw new Error(loader + " installer finished but its game profile could not be found.");
      launchVersionId = profile.name;
    }
    const instance = { id, name, version, loader, launchVersionId, directory: dir, createdAt: new Date().toISOString() };
    state.instances.push(instance);
    await writeState(state);
    return instance;
  });
  ipcMain.handle("minecraft:launch", async (_e, input) => {
    const state = await readState();
    const instance = state.instances.find(i => i.id === input.instanceId);
    if (!instance) throw new Error("Choose an instance first.");
    if (activeGames.has(instance.id)) throw new Error("This instance is already running.");
    const profile = state.profiles.find(p => p.id === (input.profileId || state.activeProfileId)) || state.profiles[0];
    if (!profile || profile.type !== "offline") throw new Error("Choose an offline profile.");
    if (!/^[A-Za-z0-9_]{3,16}$/.test(profile.name)) throw new Error("Offline username must be 3–16 letters, numbers or underscores.");
    await fs.mkdir(instance.directory, { recursive: true });
    const launcher = new Client();
    const authorization = {
      access_token: "0",
      client_token: crypto.randomUUID(),
      uuid: offlineUuid(profile.name).replace(/-/g, ""),
      name: profile.name,
      user_properties: "{}",
      meta: { type: "mojang", demo: false }
    };
    const ram = Math.max(2, Math.min(16, Number(input.ram) || 4));
    send("game:status", { state: "starting", message: "Preparing Minecraft " + instance.version + "…" });
    const options = {
      authorization,
      root: instance.directory,
      version: { number: instance.launchVersionId || instance.version, type: "release" },
      memory: { max: ram + "G", min: "1G" }
    };
    launcher.on("debug", line => sendGameLog(line));
    launcher.on("data", line => { sendGameLog(line); send("game:status", { state: "running", message: "Minecraft is running." }); });
    launcher.on("progress", progress => send("game:status", { state: "downloading", message: "Downloading game files…", progress }));
    launcher.on("download-status", progress => send("game:status", { state: "downloading", message: "Downloading Minecraft files…", progress }));
    launcher.on("close", code => {
      activeGames.delete(instance.id);
      send("game:status", { state: "closed", message: "Minecraft closed (code " + code + ")." });
    });
    try {
      const child = await launcher.launch(options);
      activeGames.set(instance.id, child);
      if (child && child.once) child.once("exit", code => {
        activeGames.delete(instance.id);
        send("game:status", { state: "closed", message: "Minecraft closed (code " + (code ?? "unknown") + ")." });
      });
      return { state: "started", message: "Minecraft is starting. First launch downloads required files." };
    } catch (err) {
      activeGames.delete(instance.id);
      send("game:status", { state: "error", message: err.message });
      throw err;
    }
  });
  ipcMain.handle("modrinth:install", async (_e, input) => {
    const state = await readState();
    const instance = state.instances.find(i => i.id === input.instanceId);
    if (!instance) throw new Error("Create or select an instance first.");
    const type = String(input.type || "mod");
    const folders = { mod: "mods", resourcepack: "resourcepacks", shader: "shaderpacks" };
    if (!folders[type]) throw new Error("This project type cannot be installed automatically yet.");
    if (type === "mod" && instance.loader === "Vanilla") throw new Error("Mods need Fabric, Forge or NeoForge. Loader installation is the next launcher milestone; resource packs and shaders can already be installed.");
    const loaders = instance.loader === "Vanilla" ? [] : [instance.loader.toLowerCase()];
    const params = new URLSearchParams();
    params.set("game_versions", JSON.stringify([instance.version]));
    if (loaders.length) params.set("loaders", JSON.stringify(loaders));
    const versions = await requestJson("https://api.modrinth.com/v2/project/" + encodeURIComponent(input.projectId) + "/version?" + params);
    const compatible = versions.find(v => v.status === "listed" && v.files && v.files.length) || versions.find(v => v.files && v.files.length);
    if (!compatible) throw new Error("No compatible " + type + " release found for Minecraft " + instance.version + ".");
    const file = compatible.files.find(f => f.primary) || compatible.files[0];
    const folder = path.join(instance.directory, folders[type]);
    await fs.mkdir(folder, { recursive: true });
    const filename = safePart(file.filename || path.basename(new URL(file.url).pathname));
    const target = path.join(folder, filename);
    const response = await fetch(file.url);
    if (!response.ok) throw new Error("Modrinth download failed (" + response.status + ").");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 250 * 1024 * 1024) throw new Error("Download is larger than the 250 MB safety limit.");
    await fs.writeFile(target, bytes);
    return { name: file.filename, version: compatible.version_number, path: target, folder: folders[type] };
  });
  ipcMain.handle("elyby:skin", async (_e, username) => {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new Error("Enter a valid Minecraft username.");
    const url = "https://skinsystem.ely.by/skins/" + encodeURIComponent(username) + ".png";
    const response = await fetch(url);
    if (response.status === 404 || response.status === 204) return { found: false, url };
    if (!response.ok) throw new Error("Ely.by request failed (" + response.status + ").");
    return { found: true, url };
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
  if (app.isPackaged) setTimeout(() => autoUpdater.checkForUpdates().catch(err => send("updater:status", { state: "error", message: err.message })), 5000);
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
