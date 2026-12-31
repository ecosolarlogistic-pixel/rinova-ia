'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('RinovaNativo', { imprime: (titulo) => ipcRenderer.invoke('imprime', String(titulo || '')) });
