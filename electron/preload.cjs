const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('lushunApp', {
  isElectron: true,
  getInfo: () => ipcRenderer.invoke('app:get-info'),
  saveTextFile: (payload) => ipcRenderer.invoke('dialog:save-text', payload),
  onMenuExport: (handler) => {
    const listener = () => handler()
    ipcRenderer.on('menu:export-route', listener)
    return () => ipcRenderer.removeListener('menu:export-route', listener)
  },
  onMenuClear: (handler) => {
    const listener = () => handler()
    ipcRenderer.on('menu:clear', listener)
    return () => ipcRenderer.removeListener('menu:clear', listener)
  },
})
