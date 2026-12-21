// Lets the app send the next activities and reminders to the Windows side (desktop panel, tray, notifications).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('uchumikaDesk', { update: (data) => ipcRenderer.send('uch-update', data) });
