const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Store = require('electron-store');

// Initialize store
const store = new Store({ name: 'casper-data' });

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 850,
    backgroundColor: '#A5B0E3', // Matches your default blue
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();

  // --- IPC HANDLERS (Fixed to match preload.js) ---

  // 1. Get Page
  ipcMain.handle('get-page', (event, dateKey) => {
    return store.get(`pages.${dateKey}`, null);
  });

  // 2. Save Page
  ipcMain.handle('save-page', (event, dateKey, data) => {
    store.set(`pages.${dateKey}`, data);
    
    // Update index for drafts list
    const index = store.get('index', {});
    index[dateKey] = {
      date: dateKey,
      kept: data.kept,
      sticker: (data.stickers && data.stickers.length > 0) ? data.stickers[0].src : null
    };
    store.set('index', index);
    return true;
  });

  // 3. List Pages
  ipcMain.handle('list-pages', () => {
    const index = store.get('index', {});
    return Object.values(index).sort((a, b) => b.date.localeCompare(a.date));
  });

  // 4. Delete Page
  ipcMain.handle('delete-page', (event, dateKey) => {
    store.delete(`pages.${dateKey}`);
    const index = store.get('index', {});
    delete index[dateKey];
    store.set('index', index);
    return true;
  });

  // 5. Themes
  ipcMain.handle('get-theme', () => {
    return store.get('theme', 'theme-default-blue');
  });

  ipcMain.handle('save-theme', (e, theme) => {
    store.set('theme', theme);
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});