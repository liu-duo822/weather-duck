const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetAPI', {
  desktop: true,
  setSize: (w, h) => ipcRenderer.send('widget-size', w, h),
  setMini: (v) => ipcRenderer.send('widget-mini', v),
  togglePin: () => ipcRenderer.invoke('widget-toggle-pin'),
  getPin: () => ipcRenderer.invoke('widget-get-pin'),
  hide: () => ipcRenderer.send('widget-hide'),
  quit: () => ipcRenderer.send('widget-quit'),
  isLogin: () => ipcRenderer.invoke('widget-is-login'),
  setLogin: (v) => ipcRenderer.invoke('widget-set-login', v),
  onMini: (cb) => ipcRenderer.on('widget-set-mini', (_e, v) => cb(!!v)),
  onPin: (cb) => ipcRenderer.on('widget-pin-changed', (_e, v) => cb(!!v))
});
