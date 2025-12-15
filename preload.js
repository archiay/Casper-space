const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('casperAPI', {
  savePage: (date, data) => ipcRenderer.invoke('save-page', date, data),
  getPage: (date) => ipcRenderer.invoke('get-page', date),
  deletePage: (date) => ipcRenderer.invoke('delete-page', date),
  listSavedPages: () => ipcRenderer.invoke('list-pages'),
  saveAssetDataUrl: (id, data) => ipcRenderer.invoke('save-asset', id, data),

  // 🔹 THESE TWO MUST EXIST
  getTheme: () => ipcRenderer.invoke('get-theme'),
  saveTheme: (theme) => ipcRenderer.invoke('save-theme', theme),
});
