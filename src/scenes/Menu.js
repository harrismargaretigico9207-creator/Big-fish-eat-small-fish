import Phaser from 'phaser'
import { SCENE_KEYS, DIFFICULTY, PALETTE } from '../config.js'
import { buildBackground, buildAmbientBubbles } from '../art/background.js'
import { button, label, stepper, panel, FONT } from '../ui.js'
import { save } from '../save.js'
import { applyVolume, setBgmTrack, sfx, unlockAudio } from '../audio.js'
import { ASSET_KEYS, BGM_TRACKS, UI_ICON_KEYS } from '../assets.js'

export default class Menu extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.MENU)
  }

  create() {
    const w = this.scale.width
    const h = this.scale.height

    // 每次进入 Menu 都要复位，否则从 Result 回来后开始按钮会失效
    this.starting = false

    this.background = buildBackground(this, { key: ASSET_KEYS.backgrounds.menu })
    this.bubbles = buildAmbientBubbles(this, 24)
    this.add.rectangle(w / 2, h / 2, 560, h, PALETTE.ink, 0.12).setDepth(-4)

    label(this, w / 2, h * 0.2, '大鱼吃小鱼', 58, '#ffd166').setShadow(0, 4, '#04121f', 8)
    label(this, w / 2, h * 0.2 + 52, '吃掉比你小的鱼，长大，别被大鱼吃掉', 18, '#cfefff')

    this.highText = label(this, w / 2, h * 0.2 + 88, '', 20, '#8ce99a')
    this.refreshHigh()

    this.mainGroup = [
      button(this, w / 2, h * 0.52, '开始游戏', () => this.startGame(), { icon: UI_ICON_KEYS.play }),
      button(this, w / 2, h * 0.52 + 66, '设置', () => this.toggleSettings(true), { icon: UI_ICON_KEYS.settings }),
      button(this, w / 2, h * 0.52 + 132, '退出游戏', () => this.quit(), { icon: UI_ICON_KEYS.exit })
    ]

    label(this, w / 2, h - 34, '移动：WASD / 方向键   暂停：ESC 或 P   开始：Enter', 16, '#cfefff')
      .setShadow(0, 2, '#04121f', 5)

    this.buildSettings()

    this.input.keyboard.on('keydown-ENTER', () => {
      if (!this.settingsOpen) this.startGame()
    })
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.settingsOpen) this.toggleSettings(false)
    })
    this.input.once('pointerdown', unlockAudio)
  }

  refreshHigh() {
    this.highText.setText(`最高分：${save.highScore}`)
  }

  buildSettings() {
    const w = this.scale.width
    const h = this.scale.height
    const cx = w / 2
    const cy = h / 2

    this.settingsOpen = false
    const g = panel(this, cx, cy, 500, 500)
    const title = label(this, cx, cy - 202, '设置', 30, '#ffd166')

    const volStep = stepper(this, cx, cy - 126, {
      text: '音量',
      get: () => `${Math.round(save.settings.volume * 100)}%`,
      onDelta: (d) => {
        const v = Phaser.Math.Clamp(save.settings.volume + d, 0, 1)
        save.patchSettings({ volume: Number(v.toFixed(2)), muted: v === 0 })
        applyVolume()
        sfx.click()
      },
      step: 0.1
    })

    const musicStep = stepper(this, cx, cy - 68, {
      text: '背景音乐',
      get: () => (
        BGM_TRACKS.find((track) => track.id === save.settings.bgmTrack) || BGM_TRACKS[0]
      ).label,
      onDelta: (d) => {
        const i = BGM_TRACKS.findIndex((track) => track.id === save.settings.bgmTrack)
        const next = BGM_TRACKS[Phaser.Math.Wrap(i + (d > 0 ? 1 : -1), 0, BGM_TRACKS.length)]
        save.patchSettings({ bgmTrack: next.id }).then(() => setBgmTrack(next.id))
      },
      step: 1
    })
    this.musicStep = musicStep

    const diffKeys = Object.keys(DIFFICULTY)
    const diffStep = stepper(this, cx, cy - 10, {
      text: '难度',
      get: () => DIFFICULTY[save.settings.difficulty].label,
      onDelta: (d) => {
        const i = diffKeys.indexOf(save.settings.difficulty)
        const next = diffKeys[Phaser.Math.Wrap(i + (d > 0 ? 1 : -1), 0, diffKeys.length)]
        save.patchSettings({ difficulty: next })
      },
      step: 1
    })

    const fpsBtn = button(this, cx, cy + 54, '', () => {
      save.patchSettings({ showFps: !save.settings.showFps }).then(() => {
        fpsBtn.setLabel(`显示帧率：${save.settings.showFps ? '开' : '关'}`)
      })
    }, { width: 300, height: 46, fontSize: 20 })
    fpsBtn.setLabel(`显示帧率：${save.settings.showFps ? '开' : '关'}`)

    const resetBtn = button(this, cx, cy + 114, '重置存档与最高分', () => {
      save.reset().then(() => {
        applyVolume()
        setBgmTrack(save.settings.bgmTrack)
        volStep.refresh()
        musicStep.refresh()
        diffStep.refresh()
        fpsBtn.setLabel(`显示帧率：${save.settings.showFps ? '开' : '关'}`)
        this.refreshHigh()
      })
    }, { width: 300, height: 46, fontSize: 20, icon: UI_ICON_KEYS.restart })

    const closeBtn = button(this, cx, cy + 168, '返回', () => this.toggleSettings(false), {
      width: 160,
      height: 44,
      fontSize: 20,
      icon: UI_ICON_KEYS.back
    })

    const info = this.add
      .text(cx, cy + 208, '', { fontFamily: FONT, fontSize: '13px', color: '#5f9cbd' })
      .setOrigin(0.5)
    save.info().then((i) => {
      if (i) info.setText(`v${i.version} · ${save.mode} · ${i.portable ? '便携版' : '安装版'}`)
    })

    this.settingsNodes = [g, title, volStep, musicStep, diffStep, fpsBtn, resetBtn, closeBtn, info]
    this.settingsNodes.forEach((n) => n.setDepth(50).setVisible(false))
  }

  toggleSettings(open) {
    this.settingsOpen = open
    this.settingsNodes.forEach((n) => n.setVisible(open))
    this.mainGroup.forEach((b) => b.setVisible(!open))
  }

  startGame() {
    // 重入保护：淡出期间连点开始（或 Enter 连按）会让 scene.start 触发多次，
    // 场景 shutdown 后相机已销毁，再访问 cameras.main 就会抛错。
    if (this.starting) return
    this.starting = true

    unlockAudio()
    this.cameras.main.fadeOut(220, 2, 18, 30)
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(SCENE_KEYS.GAME)
    })
  }

  quit() {
    // 关掉窗口即退出；浏览器里 close() 无效，退回菜单提示
    if (window.close) window.close()
  }

  update(_time, delta) {
    this.bubbles.update(delta)
  }
}
