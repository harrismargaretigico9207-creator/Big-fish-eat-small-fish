import { PALETTE, SPECIES, PLAYER, PREDATORS } from '../config.js'

// 所有素材在运行时用 Graphics 画进纹理，不读取任何图片文件。
// 好处：打包后不存在 file:// 素材 404，且风格由同一套参数保证统一。

function newGraphics(scene) {
  return scene.make.graphics({ x: 0, y: 0, add: false })
}

/**
 * 参数化画一条朝右的卡通鱼。五个鱼种和玩家都走这一个函数，
 * 只有半径与配色不同，因此天生同风格。
 */
function drawFish(g, r, color, accent, opts = {}) {
  const w = Math.round(r * 2.9)
  const h = Math.round(r * 2.0)
  const cx = w * 0.44
  const cy = h * 0.5
  const line = Math.max(2, r * 0.09)

  // 尾鳍
  g.fillStyle(accent, 1)
  g.fillTriangle(
    cx - r * 0.85, cy,
    cx - r * 1.62, cy - r * 0.7,
    cx - r * 1.62, cy + r * 0.7
  )

  // 背鳍与腹鳍
  g.fillTriangle(
    cx - r * 0.25, cy - r * 0.55,
    cx + r * 0.4, cy - r * 0.58,
    cx - r * 0.1, cy - r * 1.12
  )
  g.fillTriangle(
    cx - r * 0.2, cy + r * 0.5,
    cx + r * 0.25, cy + r * 0.52,
    cx - r * 0.35, cy + r * 0.98
  )

  // 身体
  g.fillStyle(color, 1)
  g.fillEllipse(cx, cy, r * 2.05, r * 1.4)

  // 腹部高光 + 背部暗面，做出体积感
  g.fillStyle(PALETTE.white, 0.2)
  g.fillEllipse(cx + r * 0.05, cy + r * 0.34, r * 1.5, r * 0.62)
  g.fillStyle(accent, 0.28)
  g.fillEllipse(cx - r * 0.1, cy - r * 0.38, r * 1.4, r * 0.5)

  // 竖纹：鲨鱼不画，避免大体型花掉
  if (!opts.noStripes) {
    g.fillStyle(accent, 0.32)
    g.fillEllipse(cx - r * 0.42, cy, r * 0.2, r * 1.05)
    g.fillEllipse(cx + r * 0.02, cy, r * 0.16, r * 1.15)
  }

  // 胸鳍
  g.fillStyle(accent, 0.85)
  g.fillEllipse(cx + r * 0.25, cy + r * 0.3, r * 0.55, r * 0.3)

  // 轮廓压边，让鱼在深色海水里读得清
  g.lineStyle(line, PALETTE.ink, 0.5)
  g.strokeEllipse(cx, cy, r * 2.05, r * 1.4)

  // 眼睛
  g.fillStyle(PALETTE.white, 1)
  g.fillCircle(cx + r * 0.62, cy - r * 0.2, r * 0.24)
  g.fillStyle(PALETTE.eye, 1)
  g.fillCircle(cx + r * 0.68, cy - r * 0.2, r * 0.12)

  // 鲨鱼加一排牙，视觉上"危险"提示
  if (opts.teeth) {
    g.fillStyle(PALETTE.white, 0.95)
    for (let i = 0; i < 4; i += 1) {
      const tx = cx + r * (0.62 - i * 0.22)
      g.fillTriangle(tx, cy + r * 0.5, tx + r * 0.13, cy + r * 0.5, tx + r * 0.06, cy + r * 0.72)
    }
  }

  return { w, h }
}

function makeFishTexture(scene, key, r, color, accent, opts) {
  if (scene.textures.exists(key)) return
  const g = newGraphics(scene)
  const { w, h } = drawFish(g, r, color, accent, opts)
  g.generateTexture(key, w, h)
  g.destroy()
}

function drawBarracuda(g, r, color, accent) {
  const w = Math.round(r * 3.9)
  const h = Math.round(r * 1.55)
  const cx = r * 2.05
  const cy = h * 0.5
  const line = Math.max(2, r * 0.075)

  // Deep forked tail and small swept fins keep the silhouette fast and narrow.
  g.fillStyle(accent, 1)
  g.fillTriangle(r * 0.82, cy, r * 0.12, cy - r * 0.62, r * 0.34, cy - r * 0.08)
  g.fillTriangle(r * 0.82, cy, r * 0.12, cy + r * 0.62, r * 0.34, cy + r * 0.08)
  g.fillTriangle(r * 1.65, cy - r * 0.3, r * 2.15, cy - r * 0.34, r * 1.82, cy - r * 0.72)
  g.fillTriangle(r * 1.72, cy + r * 0.28, r * 2.12, cy + r * 0.3, r * 1.87, cy + r * 0.63)

  g.fillStyle(color, 1)
  g.fillEllipse(cx, cy, r * 2.85, r * 0.82)
  g.fillTriangle(cx + r * 0.72, cy - r * 0.34, w - r * 0.08, cy, cx + r * 0.72, cy + r * 0.34)

  g.fillStyle(PALETTE.white, 0.22)
  g.fillEllipse(cx + r * 0.18, cy + r * 0.16, r * 2.35, r * 0.3)
  g.lineStyle(Math.max(1.5, r * 0.035), accent, 0.8)
  g.lineBetween(r * 0.82, cy, w - r * 0.25, cy + r * 0.05)

  g.lineStyle(line, PALETTE.ink, 0.6)
  g.strokeEllipse(cx, cy, r * 2.85, r * 0.82)
  g.beginPath()
  g.moveTo(cx + r * 0.72, cy - r * 0.34)
  g.lineTo(w - r * 0.08, cy)
  g.lineTo(cx + r * 0.72, cy + r * 0.34)
  g.strokePath()

  g.fillStyle(PALETTE.white, 1)
  g.fillCircle(w - r * 0.48, cy - r * 0.12, r * 0.13)
  g.fillStyle(PALETTE.eye, 1)
  g.fillCircle(w - r * 0.44, cy - r * 0.12, r * 0.07)
  g.lineStyle(Math.max(1.5, r * 0.035), PALETTE.ink, 0.9)
  g.lineBetween(w - r * 0.72, cy + r * 0.15, w - r * 0.1, cy + r * 0.04)

  g.fillStyle(PALETTE.white, 0.95)
  for (let i = 0; i < 3; i += 1) {
    const tx = w - r * (0.55 - i * 0.16)
    g.fillTriangle(tx, cy + r * 0.09, tx + r * 0.11, cy + r * 0.07, tx + r * 0.06, cy + r * 0.2)
  }

  return { w, h }
}

function drawHammerhead(g, r, color, accent) {
  const w = Math.round(r * 3.95)
  const h = Math.round(r * 2.25)
  const cx = r * 1.75
  const cy = h * 0.5
  const headX = r * 2.45
  const headY = cy - r * 0.42
  const headW = r * 1.2
  const headH = r * 0.68
  const line = Math.max(2, r * 0.075)

  g.fillStyle(accent, 1)
  g.fillTriangle(r * 0.78, cy, r * 0.08, cy - r * 0.7, r * 0.28, cy - r * 0.08)
  g.fillTriangle(r * 0.78, cy, r * 0.08, cy + r * 0.7, r * 0.28, cy + r * 0.08)
  g.fillTriangle(r * 1.45, cy - r * 0.42, r * 2.05, cy - r * 0.43, r * 1.72, cy - r * 1.02)
  g.fillTriangle(r * 1.65, cy + r * 0.32, r * 2.22, cy + r * 0.42, r * 1.95, cy + r * 1.02)

  g.fillStyle(color, 1)
  g.fillEllipse(cx, cy, r * 2.25, r * 1.05)
  g.fillTriangle(r * 2.25, cy - r * 0.28, headX + r * 0.1, cy - r * 0.12, headX + r * 0.1, cy + r * 0.12)
  g.fillRoundedRect(headX, headY, headW, headH, r * 0.18)

  g.fillStyle(PALETTE.white, 0.2)
  g.fillEllipse(cx + r * 0.15, cy + r * 0.27, r * 1.7, r * 0.42)
  g.fillStyle(accent, 0.25)
  g.fillEllipse(cx - r * 0.05, cy - r * 0.26, r * 1.65, r * 0.38)

  g.lineStyle(line, PALETTE.ink, 0.6)
  g.strokeEllipse(cx, cy, r * 2.25, r * 1.05)
  g.strokeRoundedRect(headX, headY, headW, headH, r * 0.18)

  // Eyes at both ends make the horizontal hammer shape readable at small scales.
  g.fillStyle(PALETTE.white, 1)
  g.fillCircle(headX + r * 0.16, cy - r * 0.1, r * 0.13)
  g.fillCircle(headX + headW - r * 0.16, cy - r * 0.1, r * 0.13)
  g.fillStyle(PALETTE.eye, 1)
  g.fillCircle(headX + r * 0.19, cy - r * 0.1, r * 0.065)
  g.fillCircle(headX + headW - r * 0.19, cy - r * 0.1, r * 0.065)
  g.lineStyle(Math.max(1.5, r * 0.04), PALETTE.ink, 0.8)
  g.lineBetween(headX + headW * 0.58, cy + r * 0.2, headX + headW - r * 0.02, cy + r * 0.2)

  g.fillStyle(PALETTE.ink, 0.92)
  g.fillEllipse(headX + headW * 0.78, cy + r * 0.28, r * 0.58, r * 0.24)
  g.fillStyle(PALETTE.white, 0.95)
  for (let i = 0; i < 3; i += 1) {
    const tx = headX + headW * 0.66 + i * r * 0.13
    g.fillTriangle(tx, cy + r * 0.26, tx + r * 0.08, cy + r * 0.26, tx + r * 0.04, cy + r * 0.43)
  }

  return { w, h }
}

function drawAnglerfish(g, r, color, accent) {
  const w = Math.round(r * 3.25)
  const h = Math.round(r * 2.72)
  const cx = r * 1.55
  const cy = r * 1.58
  const line = Math.max(2, r * 0.08)

  // Draw the lure first so its stem disappears naturally behind the forehead.
  g.lineStyle(Math.max(2, r * 0.075), accent, 0.95)
  g.beginPath()
  g.moveTo(r * 1.6, r * 0.95)
  g.lineTo(r * 1.86, r * 0.42)
  g.lineTo(r * 2.42, r * 0.25)
  g.strokePath()
  g.fillStyle(accent, 0.24)
  g.fillCircle(r * 2.48, r * 0.26, r * 0.31)
  g.fillStyle(PALETTE.bubble, 1)
  g.fillCircle(r * 2.48, r * 0.26, r * 0.18)
  g.fillStyle(PALETTE.white, 0.9)
  g.fillCircle(r * 2.43, r * 0.21, r * 0.06)

  g.fillStyle(accent, 1)
  g.fillTriangle(r * 0.68, cy, r * 0.08, cy - r * 0.58, r * 0.22, cy - r * 0.04)
  g.fillTriangle(r * 0.68, cy, r * 0.08, cy + r * 0.58, r * 0.22, cy + r * 0.04)
  g.fillTriangle(r * 1.2, cy - r * 0.65, r * 1.86, cy - r * 0.62, r * 1.42, cy - r * 1.05)
  g.fillTriangle(r * 1.18, cy + r * 0.58, r * 1.72, cy + r * 0.6, r * 1.35, cy + r * 1.02)

  g.fillStyle(color, 1)
  g.fillEllipse(cx, cy, r * 2.35, r * 1.65)
  g.fillCircle(r * 2.28, cy, r * 0.72)
  g.fillStyle(PALETTE.white, 0.12)
  g.fillEllipse(r * 1.55, cy + r * 0.38, r * 1.75, r * 0.62)

  g.lineStyle(line, PALETTE.ink, 0.65)
  g.strokeEllipse(cx, cy, r * 2.35, r * 1.65)

  // A dark oversized mouth with two irregular tooth rows reads as a threat.
  g.fillStyle(PALETTE.ink, 0.95)
  g.fillEllipse(r * 2.37, cy + r * 0.16, r * 1.1, r * 0.72)
  g.fillStyle(PALETTE.white, 0.95)
  for (let i = 0; i < 5; i += 1) {
    const tx = r * (1.95 + i * 0.19)
    const tooth = i % 2 === 0 ? 0.22 : 0.16
    g.fillTriangle(tx, cy - r * 0.13, tx + r * 0.13, cy - r * 0.1, tx + r * 0.07, cy + r * tooth)
    g.fillTriangle(tx, cy + r * 0.46, tx + r * 0.13, cy + r * 0.43, tx + r * 0.07, cy + r * (0.3 - tooth))
  }

  g.fillStyle(PALETTE.white, 1)
  g.fillCircle(r * 2.3, cy - r * 0.42, r * 0.18)
  g.fillStyle(PALETTE.eye, 1)
  g.fillCircle(r * 2.36, cy - r * 0.42, r * 0.1)

  return { w, h }
}

function makePredatorTexture(scene, predator, draw) {
  const key = `fish-${predator.key}`
  if (scene.textures.exists(key)) return
  const g = newGraphics(scene)
  const radius = predator.radius ?? Math.max(48, (predator.displayWidth ?? 240) / 3)
  const { w, h } = draw(g, radius, predator.color, predator.accent)
  g.generateTexture(key, w, h)
  g.destroy()
}

export function createFishTextures(scene) {
  SPECIES.forEach((s) => {
    makeFishTexture(scene, `fish-${s.key}`, s.radius, s.color, s.accent, {
      teeth: s.tier >= 4,
      noStripes: s.tier >= 4
    })
  })

  // 玩家纹理按最大体型绘制一次，游戏里用 setScale 缩放，避免频繁重画纹理
  makeFishTexture(scene, 'fish-player', PLAYER.maxRadius, PLAYER.color, PLAYER.accent, {})

  makePredatorTexture(scene, PREDATORS.barracuda, drawBarracuda)
  makePredatorTexture(scene, PREDATORS.hammerhead, drawHammerhead)
  makePredatorTexture(scene, PREDATORS.anglerfish, drawAnglerfish)
}

export function createBubbleTexture(scene, key = 'bubble', r = 16) {
  if (scene.textures.exists(key)) return
  const g = newGraphics(scene)
  g.fillStyle(PALETTE.bubble, 0.22)
  g.fillCircle(r, r, r * 0.94)
  g.lineStyle(Math.max(1.5, r * 0.13), PALETTE.bubble, 0.75)
  g.strokeCircle(r, r, r * 0.9)
  g.fillStyle(PALETTE.white, 0.7)
  g.fillCircle(r * 0.66, r * 0.62, r * 0.2)
  g.generateTexture(key, r * 2, r * 2)
  g.destroy()
}

export function createSparkTexture(scene, key = 'spark', r = 8) {
  if (scene.textures.exists(key)) return
  const g = newGraphics(scene)
  g.fillStyle(PALETTE.white, 1)
  g.fillCircle(r, r, r)
  g.generateTexture(key, r * 2, r * 2)
  g.destroy()
}

export function createHeartTexture(scene, key = 'heart', size = 26) {
  if (scene.textures.exists(key)) return
  const g = newGraphics(scene)
  const r = size * 0.27
  g.fillStyle(PALETTE.danger, 1)
  g.fillCircle(size * 0.33, size * 0.33, r)
  g.fillCircle(size * 0.67, size * 0.33, r)
  g.fillTriangle(size * 0.07, size * 0.42, size * 0.93, size * 0.42, size * 0.5, size * 0.95)
  g.generateTexture(key, size, size)
  g.destroy()
}

export function createAllTextures(scene) {
  createFishTextures(scene)
  createBubbleTexture(scene)
  createSparkTexture(scene)
  createHeartTexture(scene)
}
