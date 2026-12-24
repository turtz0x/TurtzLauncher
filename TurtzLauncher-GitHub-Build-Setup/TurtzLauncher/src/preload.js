const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("turtz", {
  getState: () => ipcRenderer.invoke("state:get"),
  saveState: state => ipcRenderer.invoke("state:save", state),
  getVersions: () => ipcRenderer.invoke("minecraft:versions"),
  searchModrinth: (query, type) => ipcRenderer.invoke("modrinth:search", query, type),
  openExternal: url => ipcRenderer.invoke("app:openExternal", url),
  openData: () => ipcRenderer.invoke("app:openData"),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  installUpdate: () => ipcRenderer.invoke("updater:install"),
  onUpdateStatus: callback => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("updater:status", listener);
    return () => ipcRenderer.removeListener("updater:status", listener);
  }
});
