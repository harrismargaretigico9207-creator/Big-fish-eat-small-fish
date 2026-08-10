import Phaser from 'phaser'
import { PLAYER, PLAYER_STAGES } from '../config.js'
import { applyFacing, PLAYER_VISUALS, setVisualBody } from '../assets.js'

/**
 * 玩家鱼：键盘驱动，靠加速度而非直接设速度移动，手感更"水里"。
 * 分数跨过阈值时同步切换纹理、显示宽度、逻辑半径和碰撞体。
 */
export default class Player extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y) {
    const firstVisual = PLAYER_VISUALS[0]
    const usesImageAsset = scene.textures.exists(firstVisual.key)
    super(scene, x, y, usesImageAsset ? firstVisual.key : 'fish-player')
    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.usesImageAsset = usesImageAsset
    this.stageIndex = 0
    this.facingDirection = 1
    this.radius = PLAYER_STAGES[0].radius
    this.combatSize = PLAYER_STAGES[0].combatSize
    this.baseSpeedCap = PLAYER.maxSpeed
    this.movementScale = 1
    this.setDepth(200)
    this.body.setAllowGravity(false)
    this.body.setDrag(PLAYER.drag, PLAYER.drag)
    this.body.setMaxVelocity(this.baseSpeedCap, this.baseSpeedCap)
    this.setCollideWorldBounds(true)

    this.invincibleUntil = 0
    this.applyStage(0)

    this.keys = scene.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D
    })
    this.cursors = scene.input.keyboard.createCursorKeys()
  }

  applyStage(index) {
    const nextIndex = Phaser.Math.Clamp(Math.floor(index), 0, PLAYER_STAGES.length - 1)
    const stage = PLAYER_STAGES[nextIndex]
    const visual = PLAYER_VISUALS[nextIndex] || PLAYER_VISUALS[0]

    this.stageIndex = nextIndex
    this.radius = stage.radius
    this.stageData = stage
    this.visualConfig = visual

    const growth = nextIndex / (PLAYER_STAGES.length - 1)
    this.baseSpeedCap = Phaser.Math.Linear(PLAYER.maxSpeed, PLAYER.minSpeed, growth)
    this.setMovementScale(this.movementScale)

    if (this.scene.textures.exists(visual.key)) {
      this.usesImageAsset = true
      this.setTexture(visual.key)
      this.setDisplaySize(visual.displayWidth, visual.displayWidth * (this.height / this.width))
      setVisualBody(this, visual, this.radius)
    } else {
      this.usesImageAsset = false
      this.setTexture('fish-player')
      this.setScale(this.radius / PLAYER.maxRadius)
      const bodyR = PLAYER.maxRadius * 0.84
      this.body.setCircle(bodyR)
      this.body.setOffset(this.width / 2 - bodyR, this.height / 2 - bodyR)
      this.combatSize = stage.combatSize || this.radius * 2
      this.combatHeight = this.combatSize * 0.62
    }

    // Keep the logical fallback radius for world bounds/effects, while all
    // eatability checks use the measured visible fish-body width above.
    if (!this.combatSize) this.combatSize = stage.combatSize || this.radius * 2

    applyFacing(this, this.facingDirection, visual.baseFacing)
    return this
  }

  // Retained for diagnostics and tests; gameplay progression uses score stages.
  applyRadius(radius) {
    let target = 0
    PLAYER_STAGES.forEach((stage, index) => {
      if (radius >= stage.radius) target = index
    })
    return this.applyStage(target)
  }

  /** 分数驱动离散进化，返回是否切换了形态。 */
  growTo(score) {
    let target = 0
    PLAYER_STAGES.forEach((stage, index) => {
      if (score >= stage.minScore) target = index
    })
    if (target === this.stageIndex) return false
    this.applyStage(target)
    return true
  }

  get canEatBoss() {
    return !!this.stageData.canEatBoss
  }

  makeInvincible(now) {
    this.invincibleUntil = now + PLAYER.invincibleMs
    this.scene.tweens.add({
      targets: this,
      alpha: { from: 1, to: 0.25 },
      duration: 160,
      yoyo: true,
      repeat: Math.floor(PLAYER.invincibleMs / 320),
      onComplete: () => this.setAlpha(1)
    })
  }

  get isInvincible() {
    return this.scene.time.now < this.invincibleUntil
  }

  setMovementScale(scale = 1) {
    this.movementScale = Phaser.Math.Clamp(scale, 0.4, 1)
    const speedCap = this.baseSpeedCap * this.movementScale
    this.body.setMaxVelocity(speedCap, speedCap)
    return this.movementScale
  }

  handleInput() {
    let ax = 0
    let ay = 0

    if (this.keys.left.isDown || this.cursors.left.isDown) ax -= 1
    if (this.keys.right.isDown || this.cursors.right.isDown) ax += 1
    if (this.keys.up.isDown || this.cursors.up.isDown) ay -= 1
    if (this.keys.down.isDown || this.cursors.down.isDown) ay += 1

    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay) || 1
      const accel = PLAYER.accel * this.movementScale
      this.body.setAcceleration((ax / len) * accel, (ay / len) * accel)
    } else {
      this.body.setAcceleration(0, 0)
    }

    // 朝向跟随水平速度，静止时保持上一次朝向
    if (this.body.velocity.x < -12) this.facingDirection = -1
    else if (this.body.velocity.x > 12) this.facingDirection = 1
    applyFacing(this, this.facingDirection, this.visualConfig.baseFacing)

    // 轻微俯仰，强化游动感
    const targetTilt = Phaser.Math.Clamp(this.body.velocity.y * 0.06, -18, 18)
    this.angle = Phaser.Math.Linear(this.angle, this.flipX ? -targetTilt : targetTilt, 0.12)
  }
}
