import Phaser from 'phaser'
import { SCENE_KEYS, PALETTE } from '../config.js'
import { createAllTextures } from '../art/textures.js'
import { createWaterTexture, createSeabedTexture } from '../art/background.js'
import { save } from '../save.js'
import { ASSET_KEYS, OPTIONAL_ASSET_KEYS, coverImage, preloadImageAssets } from '../assets.js'

/**
 * Boot：加载本地图片、准备程序化后备素材并读取存档，然后进入 Menu。
 */
export default class Boot extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT)
  }

  preload() {
    const w = this.scale.width
    const h = this.scale.height

    this.add
      .text(w / 2, h / 2 - 30, '大鱼吃小鱼', {
        fontFamily: '"Microsoft YaHei", sans-serif',
        fontSize: '44px',
        color: '#7fd4ff'
      })
      .setOrigin(0.5)

    this.hint = this.add
        .text(w / 2, h / 2 + 34, '正在加载本地素材…', {
        fontFamily: '"Microsoft YaHei", sans-serif',
        fontSize: '18px',
        color: '#cfefff'
      })
      .setOrigin(0.5)

    const barW = 320
    this.add
      .rectangle(w / 2, h / 2 + 76, barW, 10, PALETTE.ink, 0.6)
      .setStrokeStyle(1, PALETTE.ui, 0.5)
    this.bar = this.add.rectangle(w / 2 - barW / 2, h / 2 + 76, 0, 10, PALETTE.ui, 1).setOrigin(0, 0.5)
    this.barW = barW

    window.__assetLoadErrors = []
    this.load.on('progress', (value) => {
      this.bar.width = this.barW * value * 0.75
    })
    this.load.on('loaderror', (file) => {
      const key = file && file.key
      if (OPTIONAL_ASSET_KEYS.includes(key)) {
        window.__optionalAssetLoadErrors = window.__optionalAssetLoadErrors || []
        window.__optionalAssetLoadErrors.push(file.src || key)
        return
      }
      window.__assetLoadErrors.push(file && (file.src || key))
    })
    this.load.once(`filecomplete-image-${ASSET_KEYS.backgrounds.keyArt}`, () => {
      coverImage(
        this.add.image(w / 2, h / 2, ASSET_KEYS.backgrounds.keyArt).setDepth(-100).setAlpha(0.5),
        w,
        h
      )
    })
    preloadImageAssets(this)
  }

  async create() {
    // 图片缺失时继续使用程序化纹理，单个素材损坏不会让游戏卡在 Boot。
    const steps = [
      ['生成鱼类素材…', () => createAllTextures(this)],
      ['生成海水背景…', () => createWaterTexture(this)],
      ['生成海底场景…', () => createSeabedTexture(this)],
      ['读取本地存档…', () => save.init()]
    ]

    for (let i = 0; i < steps.length; i += 1) {
      const [label, fn] = steps[i]
      this.hint.setText(label)
      try {
        // eslint-disable-next-line no-await-in-loop
        await fn()
      } catch (err) {
        // 任何一步失败都不能让玩家卡在 Boot 上：记录后继续，
        // 缺失的纹理由后续场景按需回退，游戏仍可进入。
        console.error(`[Boot] 步骤「${label}」失败：`, err)
        window.__bootError = String((err && err.stack) || err)
      }
      this.bar.width = this.barW * (0.75 + (0.25 * (i + 1)) / steps.length)
      // 用 setTimeout 而非 this.time.delayedCall：窗口最小化或隐藏时
      // Chromium 会暂停 requestAnimationFrame，Phaser 的时钟随之停摆，
      // 那样 Boot 会永远卡住。setTimeout 在被节流时仍会触发。
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, 40))
    }

    const hintEl = document.getElementById('boot-hint')
    if (hintEl) hintEl.remove()

    this.scene.start(SCENE_KEYS.MENU)
  }
}
