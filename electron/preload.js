const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('videoStudio', {
  selectFolder: () => ipcRenderer.invoke('folder:select'),
  openFolder: (folderPath) => ipcRenderer.invoke('folder:open', folderPath),
  getFilePath: (file) => webUtils.getPathForFile(file),
  fetchMetadata: (url) => ipcRenderer.invoke('video:fetch', url),
  downloadVideo: (options) => ipcRenderer.invoke('video:download', options),
  convertMp3: (options) => ipcRenderer.invoke('audio:convert', options),
  shouldShowSupport: () => ipcRenderer.invoke('support:should-show'),
  acknowledgeSupport: () => ipcRenderer.invoke('support:acknowledge'),
  uninstallApp: () => ipcRenderer.invoke('app:uninstall'),
  checkForUpdate: () => ipcRenderer.invoke('updates:check'),
  downloadUpdate: () => ipcRenderer.invoke('updates:download'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('updates:status', listener)
    return () => ipcRenderer.removeListener('updates:status', listener)
  },
  onSupportRequested: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('show-support', listener)
    return () => ipcRenderer.removeListener('show-support', listener)
  },
  onDownloadProgress: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('download-progress', listener)
    return () => ipcRenderer.removeListener('download-progress', listener)
  },
})
