const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const isDev = !app.isPackaged
const APP_NAME = '路順 AI'

/** @type {BrowserWindow | null} */
let mainWindow = null

function getIconPath() {
  const candidates = [
    path.join(__dirname, '../build/icon.png'),
    path.join(__dirname, '../public/icon.png'),
  ]
  return candidates.find((p) => fs.existsSync(p))
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 640,
    title: APP_NAME,
    backgroundColor: '#0b1f2a',
    show: false,
    autoHideMenuBar: false,
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev) {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173'
    mainWindow.loadURL(devUrl)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

function buildMenu() {
  const template = [
    {
      label: APP_NAME,
      submenu: [
        { role: 'about', label: `關於 ${APP_NAME}` },
        { type: 'separator' },
        { role: 'quit', label: '結束' },
      ],
    },
    {
      label: '檔案',
      submenu: [
        {
          label: '匯出路線…',
          accelerator: 'CmdOrCtrl+E',
          click: () => mainWindow?.webContents.send('menu:export-route'),
        },
        {
          label: '清除規劃',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow?.webContents.send('menu:clear'),
        },
        { type: 'separator' },
        { role: 'quit', label: '結束' },
      ],
    },
    {
      label: '編輯',
      submenu: [
        { role: 'undo', label: '復原' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪下' },
        { role: 'copy', label: '複製' },
        { role: 'paste', label: '貼上' },
        { role: 'selectAll', label: '全選' },
      ],
    },
    {
      label: '檢視',
      submenu: [
        { role: 'reload', label: '重新載入' },
        { role: 'toggleDevTools', label: '開發者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '實際大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '縮小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '進入全螢幕' },
      ],
    },
    {
      label: '視窗',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'close', label: '關閉視窗' },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

ipcMain.handle('app:get-info', () => ({
  name: APP_NAME,
  version: app.getVersion(),
  isPackaged: app.isPackaged,
  platform: process.platform,
}))

ipcMain.handle('dialog:save-text', async (_event, { defaultPath, content }) => {
  const win = BrowserWindow.getFocusedWindow() || mainWindow
  const result = await dialog.showSaveDialog(win, {
    title: '匯出路線',
    defaultPath: defaultPath || '路順路線.txt',
    filters: [
      { name: '文字檔', extensions: ['txt'] },
      { name: '所有檔案', extensions: ['*'] },
    ],
  })

  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true }
  }

  fs.writeFileSync(result.filePath, content, 'utf8')
  return { ok: true, filePath: result.filePath }
})

app.whenReady().then(() => {
  app.setName(APP_NAME)
  buildMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
