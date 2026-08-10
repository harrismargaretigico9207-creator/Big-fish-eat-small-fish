import Phaser from 'phaser'
import { PALETTE, GAME_W, GAME_H } from '../config.js'
import { ASSET_KEYS, coverImage } from '../assets.js'

// 海底背景同样程序化生成：一张渐变海水纹理 + 一张沙地水草纹理，
// 生成后当静态图贴上，运行时开销接近零。

export function createWaterTexture(scene, key = 'bg-water', w = GAME_W, h = GAME_H) {
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({ x: 0, y: 0, add: false })

  // 逐条横带插值出上浅下深的海水渐变
  const bands = 64
  const top = Phaser.Display.Color.IntegerToColor(PALETTE.deepTop)
  const bottom = Phaser.Display.Color.IntegerToColor(PALETTE.deepBottom)
  for (let i = 0; i < bands; i += 1) {
    const t = i / (bands - 1)
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, 100, t * 100)
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1)
    g.fillRect(0, Math.floor((h * i) / bands), w, Math.ceil(h / bands) + 1)
  }

  // 斜向光束，给静态背景一点纵深
  for (let i = 0; i < 5; i += 1) {
    const x = (w / 5) * i + 60
    g.fillStyle(PALETTE.white, 0.045)
    g.fillTriangle(x, -40, x + 120, -40, x + 320, h * 0.78)
  }

  g.generateTexture(key, w, h)
  g.destroy()
  return key
}

function drawWeed(g, x, baseY, height, width, color) {
  // 用一串交错的圆堆出水草，比贝塞尔便宜且形状够自然
  const segments = Math.max(4, Math.floor(height / 14))
  for (let i = 0; i < segments; i += 1) {
    const t = i / segments
    const sway = Math.sin(t * Math.PI * 1.6) * width * 1.5
    const r = width * (1 - t * 0.55)
    g.fillStyle(color, 0.92)
    g.fillCircle(x + sway, baseY - height * t, Math.max(1.5, r))
  }
}

export function createSeabedTexture(scene, key = 'bg-seabed', w = GAME_W, h = 220) {
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({ x: 0, y: 0, add: false })
  const rnd = new Phaser.Math.RandomDataGenerator(['bigfish-seabed'])

  const sandTop = h * 0.42

  // 礁石：贴在沙地后方
  for (let i = 0; i < 7; i += 1) {
    const x = rnd.between(40, w - 40)
    const rw = rnd.between(70, 190)
    const rh = rnd.between(30, 78)
    g.fillStyle(PALETTE.rock, 0.9)
    g.fillEllipse(x, sandTop + 14, rw, rh)
    g.fillStyle(PALETTE.white, 0.05)
    g.fillEllipse(x - rw * 0.15, sandTop + 4, rw * 0.5, rh * 0.4)
  }

  // 水草：先深色后亮色，形成层次
  for (let i = 0; i < 26; i += 1) {
    const x = rnd.between(10, w - 10)
    drawWeed(g, x, sandTop + 20, rnd.between(60, 150), rnd.between(4, 8), PALETTE.weed)
  }
  for (let i = 0; i < 16; i += 1) {
    const x = rnd.between(10, w - 10)
    drawWeed(g, x, sandTop + 26, rnd.between(40, 100), rnd.between(3, 6), PALETTE.weedLight)
  }

  // 沙地：起伏的上沿 + 实心底
  g.fillStyle(PALETTE.sand, 1)
  g.beginPath()
  g.moveTo(0, h)
  g.lineTo(0, sandTop + 30)
  for (let x = 0; x <= w; x += 40) {
    const y = sandTop + 30 + Math.sin(x * 0.014) * 12 + Math.sin(x * 0.037) * 6
    g.lineTo(x, y)
  }
  g.lineTo(w, h)
  g.closePath()
  g.fillPath()

  // 沙面颗粒
  for (let i = 0; i < 150; i += 1) {
    const x = rnd.between(0, w)
    const y = rnd.between(Math.floor(sandTop + 46), h - 4)
    g.fillStyle(PALETTE.sandDark, 0.5)
    g.fillCircle(x, y, rnd.between(1, 3))
  }

  g.generateTexture(key, w, h)
  g.destroy()
  return key
}

function buildEdgeDecorations(scene) {
  const w = scene.scale.width
  const h = scene.scale.height
  const placements = [
    { key: 'coral-bottom-left', x: 0, y: h, width: 125, originX: 0 },
    { key: 'seaweed-cluster-b', x: 142, y: h + 2, width: 70, originX: 0.5 },
    { key: 'rocks-and-shells', x: w - 16, y: h + 4, width: 155, originX: 1 },
    { key: 'seaweed-cluster-d', x: w - 152, y: h + 5, width: 105, originX: 0.5 }
  ]

  return placements.flatMap((item) => {
    if (!scene.textures.exists(item.key)) return []
    const image = scene.add.image(item.x, item.y, item.key).setOrigin(item.originX, 1)
    image.setDisplaySize(item.width, item.width * (image.height / image.width))
    image.setDepth(-20).setAlpha(0.72)
    return [image]
  })
}

/** 在场景里铺好背景，返回创建的对象便于场景控制层级。 */
export function buildBackground(scene, options = {}) {
  const w = scene.scale.width
  const h = scene.scale.height
  const key = options.key || ASSET_KEYS.backgrounds.game

  if (scene.textures.exists(key)) {
    const water = coverImage(scene.add.image(w / 2, h / 2, key), w, h).setDepth(-100)
    const decorations = options.decorations ? buildEdgeDecorations(scene) : []
    return { water, seabed: null, decorations }
  }

  createWaterTexture(scene)
  createSeabedTexture(scene)

  const water = scene.add.image(0, 0, 'bg-water').setOrigin(0, 0).setDisplaySize(w, h).setDepth(-30)
  const seabed = scene.add
    .image(0, h, 'bg-seabed')
    .setOrigin(0, 1)
    .setDisplaySize(w, 220)
    .setDepth(-20)

  return { water, seabed }
}

/** 常驻上浮气泡，给画面一点活气 */
export function buildAmbientBubbles(scene, count = 22) {
  const w = scene.scale.width
  const h = scene.scale.height
  const bubbles = []

  for (let i = 0; i < count; i += 1) {
    const b = scene.add
      .image(Phaser.Math.Between(0, w), Phaser.Math.Between(0, h), 'bubble')
      .setDepth(-10)
      .setAlpha(Phaser.Math.FloatBetween(0.15, 0.45))
      .setScale(Phaser.Math.FloatBetween(0.2, 0.75))
    b.riseSpeed = Phaser.Math.Between(14, 46)
    b.drift = Phaser.Math.FloatBetween(-10, 10)
    bubbles.push(b)
  }

  return {
    list: bubbles,
    update(dt) {
      const sec = dt / 1000
      bubbles.forEach((b) => {
        b.y -= b.riseSpeed * sec
        b.x += Math.sin(b.y * 0.02) * b.drift * sec
        if (b.y < -20) {
          b.y = h + 20
          b.x = Phaser.Math.Between(0, w)
        }
      })
    }
  }
}
