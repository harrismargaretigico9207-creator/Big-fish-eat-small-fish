'use strict'
// 冒烟测试主进程：加载真实页面并注入脚本驱动一局游戏。
// 用 Electron 自带的 executeJavaScript，不需要 CDP 或额外依赖。
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')

const ROOT = path.join(__dirname, '..')
const SCREENSHOT_DIR = path.join(ROOT, 'test-artifacts')
const results = []
const rendererErrors = []

// Codex 或终端中断测试时会先关闭输出管道，而 Electron 可能还在收尾。
// 吞掉断管错误，让测试继续写结果并自行退出，避免 Windows 弹主进程异常框。
function ignoreBrokenPipe(stream) {
  stream.on('error', (err) => {
    if (err.code !== 'EPIPE') process.exitCode = 1
  })
}
ignoreBrokenPipe(process.stdout)
ignoreBrokenPipe(process.stderr)

// 测试机可能禁止 Electron 在项目目录写缓存，且没有可用的 GPU 子进程。
// 将测试数据隔离到临时目录，避免权限和历史存档影响结果。
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-gpu-compositing')
app.commandLine.appendSwitch('in-process-gpu')

function check(id, name, pass, detail = '') {
  results.push({ id, name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${detail ? '  → ' + detail : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

app.whenReady().then(async () => {
  // 存档隔离到临时目录，避免污染真实存档
  app.setPath('userData', path.join(os.tmpdir(), 'bigfish-smoke-userdata'))
  const store = require('../electron/store.cjs')
  ipcMain.handle('save:load', () => store.read())
  ipcMain.handle('save:write', (_e, d) => store.write(d))
  ipcMain.handle('save:submit-score', (_e, s) => store.submitScore(s))
  ipcMain.handle('save:reset', () => store.resetAll())
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), portable: false, savePath: store.savePath() }))

  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    show: true,
    webPreferences: {
      preload: path.join(ROOT, 'electron', 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false
    }
  })

  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2 && !/Autofill|DevTools|GPU/i.test(message)) rendererErrors.push(message)
  })

  await win.loadFile(path.join(ROOT, 'dist', 'index.html'), { hash: 'smoke' })

  const run = (expr) => win.webContents.executeJavaScript(expr, true)
  const capture = async (name, size) => {
    if (size) {
      win.setContentSize(size.width, size.height)
      await sleep(260)
    }
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
    const image = await win.webContents.capturePage()
    fs.writeFileSync(path.join(SCREENSHOT_DIR, `${name}.png`), image.toPNG())
  }

  try {
    // 轮询等 Menu 就绪，比固定 sleep 稳
    for (let i = 0; i < 80; i += 1) {
      const ready = await run(`!!(window.__game && window.__game.scene.isActive('Menu'))`).catch(() => false)
      if (ready) break
      await sleep(400)
    }

    await require('./smoke-cases.cjs')({ run, sleep, check, capture })
  } catch (err) {
    check('EXC', '测试执行异常', false, err.message)
  }

  check('C1', 'renderer 无控制台报错', rendererErrors.length === 0,
    rendererErrors.slice(0, 3).join(' | '))

  const failed = results.filter((r) => !r.pass)
  console.log(`\n合计 ${results.length} 项，失败 ${failed.length} 项`)
  fs.writeFileSync(path.join(ROOT, 'smoke-results.json'), JSON.stringify(results, null, 2))

  app.exit(failed.length === 0 ? 0 : 1)
})
