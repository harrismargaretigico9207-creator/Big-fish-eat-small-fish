import Phaser from 'phaser'
import { SCENE_KEYS } from '../config.js'
import { button, label, overlay, panel, stepper } from '../ui.js'
import { save } from '../save.js'
import { applyVolume, setBgmTrack, sfx } from '../audio.js'
import { buildBackground } from '../art/background.js'
import { ASSET_KEYS, BGM_TRACKS, UI_ICON_KEYS } from '../assets.js'

/** Pause 覆盖在 Game 之上，Game 处于 pause 状态，恢复后进度不丢 */
export default class Pause extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.PAUSE)
  }

  create(data) {
    const cx = this.scale.width / 2
    const cy = this.scale.height / 2

    this.background = buildBackground(this, { key: ASSET_KEYS.backgrounds.menu })
    overlay(this, 0.58).setDepth(0)
    panel(this, cx, cy, 480, 500).setDepth(1)

    label(this, cx, cy - 200, '已暂停', 36, '#ffd166').setDepth(2)
    label(this, cx, cy - 158, `当前分数 ${data.score}　难度 Lv.${data.level}`, 18, '#cfefff').setDepth(2)

    const volStep = stepper(this, cx, cy - 100, {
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
    volStep.setDepth(2)

    const musicStep = stepper(this, cx, cy - 44, {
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
    musicStep.setDepth(2)
    this.musicStep = musicStep

    button(this, cx, cy + 32, '继续游戏 (ESC)', () => this.resumeGame(), { icon: UI_ICON_KEYS.play }).setDepth(2)
    button(this, cx, cy + 98, '重新开始', () => this.restart(), { icon: UI_ICON_KEYS.restart }).setDepth(2)
    button(this, cx, cy + 164, '返回主菜单', () => this.toMenu(), { icon: UI_ICON_KEYS.home }).setDepth(2)

    this.input.keyboard.on('keydown-ESC', () => this.resumeGame())
    this.input.keyboard.on('keydown-P', () => this.resumeGame())
  }

  resumeGame() {
    this.scene.stop()
    this.scene.resume(SCENE_KEYS.GAME)
  }

  restart() {
    this.scene.stop()
    this.scene.stop(SCENE_KEYS.GAME)
    this.scene.start(SCENE_KEYS.GAME)
  }

  toMenu() {
    this.scene.stop()
    this.scene.stop(SCENE_KEYS.GAME)
    this.scene.start(SCENE_KEYS.MENU)
  }
}
