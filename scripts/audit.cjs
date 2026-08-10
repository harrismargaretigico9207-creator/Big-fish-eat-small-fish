// 离线性与安全模型静态审计：扫描源码中的远程引用与危险配置
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const SCAN_DIRS = ['src', 'electron']
const SCAN_FILES = ['index.html', 'package.json', 'vite.config.mjs']

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, acc)
    else acc.push(p)
  }
  return acc
}

const files = []
SCAN_DIRS.forEach((d) => {
  const full = path.join(ROOT, d)
  if (fs.existsSync(full)) walk(full, files)
})
SCAN_FILES.forEach((f) => {
  const full = path.join(ROOT, f)
  if (fs.existsSync(full)) files.push(full)
})

const CHECKS = [
  { id: 'O1', name: '无 http(s) 外链', re: /https?:\/\/(?!localhost|127\.0\.0\.1)/g, allow: /npmjs|LICENSE/ },
  {
    id: 'O2',
    name: '无远程或绝对素材路径',
    re: /(?:https?:\/\/|file:\/\/|[A-Za-z]:[\\/])[^'"\s)]*\.(png|jpg|jpeg|gif|mp3|ogg|wav|ttf|woff2?)\b/gi
  },
  { id: 'O3', name: '无网络请求 API', re: /\b(fetch\s*\(|XMLHttpRequest|new\s+WebSocket|axios|EventSource)\b/g },
  { id: 'O4', name: '无 CDN 字体', re: /(fonts\.googleapis|fonts\.gstatic|@import\s+url)/g },
  { id: 'S1', name: '无 nodeIntegration: true', re: /nodeIntegration\s*:\s*true/g },
  { id: 'S2', name: '无 contextIsolation: false', re: /contextIsolation\s*:\s*false/g },
  { id: 'S3', name: '无 sandbox: false', re: /sandbox\s*:\s*false/g },
  { id: 'S4', name: '无 webSecurity: false', re: /webSecurity\s*:\s*false/g },
  { id: 'S5', name: '无 remote 模块', re: /@electron\/remote|require\(['"]electron['"]\)\.remote/g },
  { id: 'S6', name: '无 eval', re: /\beval\s*\(/g }
]

let failed = 0
const results = []

CHECKS.forEach((c) => {
  const hits = []
  files.forEach((f) => {
    const rel = path.relative(ROOT, f)
    const text = fs.readFileSync(f, 'utf8')
    text.split('\n').forEach((line, i) => {
      c.re.lastIndex = 0
      if (c.re.test(line)) {
        if (c.allow && c.allow.test(line)) return
        hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 90)}`)
      }
    })
  })
  const pass = hits.length === 0
  if (!pass) failed += 1
  results.push({ id: c.id, name: c.name, pass, hits })
})

// 正向检查：这些配置必须存在
const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.cjs'), 'utf8')
const preloadSrc = fs.readFileSync(path.join(ROOT, 'electron', 'preload.cjs'), 'utf8')
const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
const assetsSrc = fs.readFileSync(path.join(ROOT, 'src', 'assets.js'), 'utf8')
const publicAssetRoot = path.join(ROOT, 'public', 'assets', 'fish-game')
const runtimeAssetDirs = ['sprites', 'backgrounds', 'decorations', 'effects', 'icons', 'audio', 'ui-icons']
const rawReferenced = files.some((f) => /assets[\\/]fish-game[\\/]raw|["'`]raw[\\/]/i.test(fs.readFileSync(f, 'utf8')))

const MUST = [
  { id: 'S7', name: 'contextIsolation: true 已启用', ok: /contextIsolation:\s*true/.test(mainSrc) },
  { id: 'S8', name: 'nodeIntegration: false 已启用', ok: /nodeIntegration:\s*false/.test(mainSrc) },
  { id: 'S9', name: 'sandbox: true 已启用', ok: /sandbox:\s*true/.test(mainSrc) },
  { id: 'S10', name: '导航拦截已设置', ok: /will-navigate/.test(mainSrc) && /setWindowOpenHandler/.test(mainSrc) },
  { id: 'S11', name: 'contextBridge 暴露 API', ok: /contextBridge\.exposeInMainWorld/.test(preloadSrc) },
  { id: 'S12', name: 'CSP 为 default-src self', ok: /default-src 'self'/.test(htmlSrc) },
  { id: 'O5', name: '素材根使用相对路径', ok: /ASSET_ROOT\s*=\s*['"]\.\/assets\/fish-game['"]/.test(assetsSrc) },
  {
    id: 'O6',
    name: '七个运行时素材目录齐全',
    ok: runtimeAssetDirs.every((dir) => fs.existsSync(path.join(publicAssetRoot, dir)))
  },
  { id: 'O7', name: '运行代码未引用 raw 备份目录', ok: !rawReferenced }
]

MUST.forEach((m) => {
  if (!m.ok) failed += 1
  results.push({ id: m.id, name: m.name, pass: m.ok, hits: m.ok ? [] : ['未检测到'] })
})

// preload 暴露的方法数量
const exposed = (preloadSrc.match(/^\s{2}\w+:\s*\(/gm) || []).length
const okCount = exposed === 5
if (!okCount) failed += 1
results.push({
  id: 'S13',
  name: `preload 暴露方法数 = 5（实测 ${exposed}）`,
  pass: okCount,
  hits: okCount ? [] : [`实际 ${exposed} 个`]
})

console.log(`扫描文件数：${files.length}\n`)
results.forEach((r) => {
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}`)
  r.hits.slice(0, 5).forEach((h) => console.log(`        ${h}`))
})
console.log(`\n合计 ${results.length} 项，失败 ${failed} 项`)
process.exit(failed === 0 ? 0 : 1)
