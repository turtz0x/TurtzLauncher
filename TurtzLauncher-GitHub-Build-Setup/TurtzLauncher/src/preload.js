const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("turtz", {
  getState: () => ipcRenderer.invoke("state:get"),
  saveState: state => ipcRenderer.invoke("state:save", state),
  getVersions: () => ipcRenderer.invoke("minecraft:versions"),
  createInstance: input => ipcRenderer.invoke("instances:create", input),
  launchMinecraft: input => ipcRenderer.invoke("minecraft:launch", input),
  searchModrinth: (query, type) => ipcRenderer.invoke("modrinth:search", query, type),
  installModrinth: input => ipcRenderer.invoke("modrinth:install", input),
  getElyBySkin: username => ipcRenderer.invoke("elyby:skin", username),
  openExternal: url => ipcRenderer.invoke("app:openExternal", url),
  openData: () => ipcRenderer.invoke("app:openData"),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  installUpdate: () => ipcRenderer.invoke("updater:install"),
  onUpdateStatus: callback => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("updater:status", listener);
    return () => ipcRenderer.removeListener("updater:status", listener);
  },
  onGameStatus: callback => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("game:status", listener);
    return () => ipcRenderer.removeListener("game:status", listener);
  },
  onGameLog: callback => {
    const listener = (_event, line) => callback(line);
    ipcRenderer.on("game:log", listener);
    return () => ipcRenderer.removeListener("game:log", listener);
  }
});
