import Phaser from 'phaser'
import { PALETTE } from './config.js'
import { sfx, unlockAudio } from './audio.js'

const FONT = '"Microsoft YaHei", "微软雅黑", sans-serif'

export function label(scene, x, y, text, size = 20, color = '#e8f7ff') {
  return scene.add
    .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color })
    .setOrigin(0.5)
}

/** 统一样式的按钮：圆角底 + 文字，带 hover/press 反馈与键盘可达性 */
export function button(scene, x, y, text, onClick, opts = {}) {
  const w = opts.width || 260
  const h = opts.height || 54
  const hitPadding = opts.hitPadding ?? 4
  const container = scene.add.container(x, y)

  const bg = scene.add.graphics()
  const draw = (fill, alpha, strokeAlpha) => {
    bg.clear()
    bg.fillStyle(fill, alpha)
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12)
    bg.lineStyle(2, PALETTE.ui, strokeAlpha)
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12)
  }
  draw(PALETTE.ink, 0.72, 0.55)

  const txt = scene.add
    .text(0, 0, text, {
      fontFamily: FONT,
      fontSize: `${opts.fontSize || 22}px`,
      color: opts.color || '#e8f7ff'
    })
    .setOrigin(0.5)

  const icon = opts.icon && scene.textures.exists(opts.icon)
    ? scene.add.image(0, 0, opts.icon).setDisplaySize(opts.iconSize || 22, opts.iconSize || 22).setTintFill(0xe8f7ff)
    : null

  const layoutContent = () => {
    if (!icon) {
      txt.setX(0)
      return
    }
    const gap = 10
    const total = icon.displayWidth + gap + txt.width
    icon.setX(-total / 2 + icon.displayWidth / 2)
    txt.setX(-total / 2 + icon.displayWidth + gap + txt.width / 2)
  }
  layoutContent()

  // Keep the interactive surface separate from the visual container. This follows
  // Phaser's Zone pattern for stable, non-rendering hit areas.
  const hit = scene.add.zone(0, 0, w + hitPadding * 2, h + hitPadding * 2)
    .setInteractive({ useHandCursor: true })

  container.add([bg, ...(icon ? [icon] : []), txt, hit])
  container.setSize(w, h)

  let pressed = false
  let fired = false

  const reset = () => {
    pressed = false
    fired = false
    draw(PALETTE.ink, 0.72, 0.55)
    txt.setY(0)
  }

  const activate = (pointer) => {
    if (fired || (pointer && pointer.button !== undefined && pointer.button !== 0)) return
    fired = true
    unlockAudio()
    sfx.click()
    onClick()
  }

  hit.on('pointerover', () => {
    if (!pressed) {
      draw(PALETTE.deepTop, 0.85, 1)
    }
  })
  hit.on('pointerout', () => {
    reset()
  })
  hit.on('pointerdown', (pointer) => {
    if (pointer && pointer.button !== undefined && pointer.button !== 0) return
    pressed = true
    fired = false
    draw(PALETTE.deepTop, 0.95, 1)
    txt.setY(1)
  })
  hit.on('pointerup', (pointer) => {
    if (!pressed) return
    reset()
    activate(pointer)
  })
  hit.on('pointerupoutside', reset)

  container.inputHit = hit
  container.setLabel = (s) => {
    txt.setText(s)
    layoutContent()
  }
  return container
}

/**
 * 横向数值调节控件：[-] 值 [+]
 * 用按钮而不是拖拽滑块，键鼠与低分辨率下都好点。
 */
export function stepper(scene, x, y, opts) {
  const { text, get, onDelta, step = 0.1, width = 300 } = opts
  const container = scene.add.container(x, y)

  const title = scene.add
    .text(-width / 2, 0, text, { fontFamily: FONT, fontSize: '20px', color: '#cfefff' })
    .setOrigin(0, 0.5)

  const value = scene.add
    .text(width / 2 - 100, 0, get(), {
      fontFamily: FONT,
      fontSize: `${opts.valueFontSize || 20}px`,
      color: '#ffd166'
    })
    .setOrigin(0.5)

  const refresh = () => value.setText(get())

  const minus = button(scene, width / 2 - 180, 0, '−', () => { onDelta(-step); refresh() }, {
    width: 40,
    height: 40,
    fontSize: 22
  })
  const plus = button(scene, width / 2 - 20, 0, '+', () => { onDelta(step); refresh() }, {
    width: 40,
    height: 40,
    fontSize: 22
  })

  container.add([title, minus, value, plus])
  container.refresh = refresh
  return container
}

/** 半透明遮罩，用于 Pause / Result 覆盖在 Game 之上 */
export function overlay(scene, alpha = 0.62) {
  return scene.add
    .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x02121e, alpha)
    .setOrigin(0, 0)
}

/** 圆角面板 */
export function panel(scene, x, y, w, h) {
  const g = scene.add.graphics()
  g.fillStyle(PALETTE.ink, 0.88)
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 18)
  g.lineStyle(2, PALETTE.ui, 0.6)
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 18)
  return g
}

export { FONT }
