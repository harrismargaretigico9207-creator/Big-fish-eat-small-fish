import Phaser from 'phaser'
import { SCENE_KEYS } from '../config.js'
import { button, label, overlay, panel } from '../ui.js'
import { buildBackground } from '../art/background.js'
import { ASSET_KEYS, UI_ICON_KEYS } from '../assets.js'
import { spawnScoreBurst } from '../art/effects.js'

/** Result：一局结束后的结算，展示分数、统计与新纪录 */
export default class Result extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.RESULT)
  }

  create(data) {
    const cx = this.scale.width / 2
    const cy = this.scale.height / 2
    this.victory = !!data.victory

    this.background = buildBackground(this, { key: ASSET_KEYS.backgrounds.keyArt })
    overlay(this, 0.62).setDepth(0)
    panel(this, cx, cy, 460, 430).setDepth(1)

    label(
      this,
      cx,
      cy - 178,
      this.victory ? '胜利！' : '游戏结束',
      40,
      this.victory ? '#8ce99a' : '#ff6b6b'
    ).setDepth(2)

    const scoreText = label(this, cx, cy - 118, `${data.score}`, 56, '#ffd166').setDepth(2)
    this.tweens.add({
      targets: scoreText,
      scale: { from: 0.5, to: 1 },
      duration: 380,
      ease: 'Back.easeOut'
    })

    if (data.isNewRecord) {
      spawnScoreBurst(this, cx, cy - 72)
      const rec = label(this, cx, cy - 68, '★ 新纪录 ★', 24, '#8ce99a').setDepth(2)
      this.tweens.add({ targets: rec, alpha: { from: 0.35, to: 1 }, duration: 520, yoyo: true, repeat: -1 })
    } else {
      label(this, cx, cy - 68, `最高分 ${data.highScore}`, 20, '#8ce99a').setDepth(2)
    }

    const stats = [
      `吃掉鱼数：${data.eaten}`,
      `存活时间：${data.seconds} 秒`,
      `到达难度：Lv.${data.level}`
    ]
    if (this.victory) stats[2] = '最终目标：已吞噬大白鲨'
    stats.forEach((s, i) => {
      label(this, cx, cy - 20 + i * 30, s, 18, '#cfefff').setDepth(2)
    })

    button(this, cx, cy + 106, '再来一局 (Enter)', () => this.again(), { icon: UI_ICON_KEYS.restart }).setDepth(2)
    button(this, cx, cy + 168, '返回主菜单', () => this.toMenu(), { icon: UI_ICON_KEYS.home }).setDepth(2)

    this.input.keyboard.on('keydown-ENTER', () => this.again())
    this.input.keyboard.on('keydown-ESC', () => this.toMenu())
  }

  again() {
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
