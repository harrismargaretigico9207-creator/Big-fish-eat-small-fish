import Phaser from 'phaser'
import { PALETTE, SPECIES, EAT_MARGIN, PLAYER_STAGES } from './config.js'
import { FONT } from './ui.js'
import { save } from './save.js'

/** 游戏内 HUD：分数、生命、等级、可吃提示、飘字与横幅 */
export default class HUD {
  constructor(scene) {
    this.scene = scene
    const w = scene.scale.width

    const bar = scene.add.graphics().setDepth(300)
    bar.fillStyle(PALETTE.ink, 0.55)
    bar.fillRoundedRect(12, 10, w - 24, 52, 12)

    this.scoreText = scene.add
      .text(30, 22, '分数 0', { fontFamily: FONT, fontSize: '24px', color: '#ffd166' })
      .setDepth(301)

    this.highText = scene.add
      .text(30, 70, '', { fontFamily: FONT, fontSize: '15px', color: '#8ce99a' })
      .setDepth(301)

    this.levelText = scene.add
      .text(w / 2, 24, '', { fontFamily: FONT, fontSize: '20px', color: '#7fd4ff' })
      .setOrigin(0.5, 0)
      .setDepth(301)

    this.hintText = scene.add
      .text(w / 2, 70, '', { fontFamily: FONT, fontSize: '15px', color: '#cfefff' })
      .setOrigin(0.5, 0)
      .setDepth(301)

    this.hearts = []
    this.heartsRight = w - 30

    this.pauseHint = scene.add
      .text(w - 30, 70, 'ESC 暂停', { fontFamily: FONT, fontSize: '15px', color: '#5f9cbd' })
      .setOrigin(1, 0)
      .setDepth(301)

    this.fpsText = scene.add
      .text(30, scene.scale.height - 28, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#5f9cbd'
      })
      .setDepth(301)
    this.showFps = !!save.settings.showFps

    this.bannerText = scene.add
      .text(w / 2, scene.scale.height * 0.32, '', {
        fontFamily: FONT,
        fontSize: '38px',
        color: '#ffd166'
      })
      .setOrigin(0.5)
      .setDepth(302)
      .setAlpha(0)
  }

  setScore(score) {
    this.scoreText.setText(`分数 ${score}`)
    this.scene.tweens.add({
      targets: this.scoreText,
      scale: { from: 1.18, to: 1 },
      duration: 160
    })
  }

  setHigh(high) {
    this.highText.setText(`最高分 ${high}`)
  }

  setLevel(level) {
    this.levelText.setText(`难度 Lv.${level}`)
  }

  setLives(lives) {
    this.hearts.forEach((h) => h.destroy())
    this.hearts = []
    for (let i = 0; i < lives; i += 1) {
      this.hearts.push(
        this.scene.add
          .image(this.heartsRight - i * 34, 36, 'heart')
          .setOrigin(1, 0.5)
          .setDepth(301)
      )
    }
  }

  /** 提示当前体型能吃到哪一档鱼，帮玩家判断风险 */
  setNextTierHint(player, score = 0) {
    const playerSize = player.combatSize || player.radius * 2
    const edible = SPECIES.filter((s) => (s.combatSize || s.radius * 2) <= playerSize * EAT_MARGIN)
    const top = edible.length ? edible[edible.length - 1].label : '暂时吃不掉任何鱼'
    const nextStage = PLAYER_STAGES[player.stageIndex + 1]
    if (!nextStage) {
      this.hintText.setText('最终形态　目标：吞噬大白鲨')
      return
    }

    const remaining = Math.max(0, nextStage.minScore - score)
    this.hintText.setText(
      `形态 ${player.stageIndex + 1}/${PLAYER_STAGES.length}　可吃：${top}　进化还需 ${remaining} 分`
    )
  }

  floatText(x, y, text, color = '#ffffff') {
    const t = this.scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '22px', color })
      .setOrigin(0.5)
      .setDepth(305)
    this.scene.tweens.add({
      targets: t,
      y: y - 46,
      alpha: 0,
      duration: 620,
      onComplete: () => t.destroy()
    })
  }

  banner(text) {
    this.bannerText.setText(text).setAlpha(0).setScale(0.8)
    this.scene.tweens.add({
      targets: this.bannerText,
      alpha: { from: 0, to: 1 },
      scale: { from: 0.8, to: 1 },
      duration: 240,
      yoyo: true,
      hold: 620
    })
  }

  update() {
    if (this.showFps) {
      this.fpsText.setText(`FPS ${Math.round(this.scene.game.loop.actualFps)}`)
    } else if (this.fpsText.text) {
      this.fpsText.setText('')
    }
  }
}
