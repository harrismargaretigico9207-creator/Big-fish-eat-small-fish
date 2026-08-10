'use strict'

const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron')
const path = require('path')

// 便携版：electron-builder 的 portable target 会注入 PORTABLE_EXECUTABLE_DIR。
// 把存档重定向到 exe 同级目录，做到"拷走文件夹就带走进度"，且不写注册表/AppData。
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR
if (portableDir) {
  app.setPath('userData', path.join(portableDir, 'BigFish-Data'))
}

// store 必须在 userData 重定向之后再 require，它内部会读 app.getPath('userData')
const store = require('./store.cjs')

const isDev = !app.isPackaged && !!process.env.VITE_DEV_SERVER_URL
let mainWindow = null

function createWindow() {
  const windowIcon = app.isPackaged
    ? path.join(__dirname, '..', 'dist', 'assets', 'fish-game', 'icons', 'fish-game-icon.ico')
    : path.join(__dirname, '..', 'public', 'assets', 'fish-game', 'icons', 'fish-game-icon.ico')

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    backgroundColor: '#04121f',
    show: false,
    autoHideMenuBar: true,
    title: '大鱼吃小鱼',
    icon: windowIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      // 三道锁：renderer 里没有 Node，世界隔离，且跑在沙箱进程中
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false
    }
  })

  Menu.setApplicationMenu(null)

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  // 游戏是纯离线单页，任何跳转或新窗口都不是预期行为，一律拦掉。
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL()
    if (url !== current) event.preventDefault()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function registerIpc() {
  ipcMain.handle('save:load', () => store.read())
  ipcMain.handle('save:write', (_event, data) => store.write(data))
  ipcMain.handle('save:submit-score', (_event, score) => store.submitScore(score))
  ipcMain.handle('save:reset', () => store.resetAll())
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    portable: !!portableDir,
    savePath: store.savePath(),
    electron: process.versions.electron,
    chrome: process.versions.chrome
  }))
}

// 双击第二次 exe 时聚焦已有窗口，而不是开出两份游戏抢存档
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    registerIpc()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
