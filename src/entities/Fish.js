import Phaser from 'phaser'
import { SPECIES } from '../config.js'
import { applyFacing, pickFishTexture, setVisualBody } from '../assets.js'

/**
 * NPC 鱼：从屏幕左右两侧游入，带随机游动（正弦起伏 + 偶发转向）。
 * 用 Arcade 物理体，半径决定吃与被吃。
 */
export default class Fish extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y, species) {
    super(scene, x, y, `fish-${species.key}`)
    this.speciesKey = species.key
  }

  /** 复用对象池时重新初始化，避免每次 new 造成 GC 抖动 */
  spawn(x, y, species, speedScale) {
    this.speciesData = species
    this.speciesKey = species.key
    this.radius = species.radius
    this.combatSize = species.combatSize || species.radius * 2
    this.scoreValue = species.score
    this.isBoss = !!species.isBoss
    this.swimStyle = species.swimStyle || 'wander'

    const visual = pickFishTexture(this.scene, species.key)
    this.visualConfig = visual
    this.setTexture(visual.key)
    this.setScale(1)
    if (visual.displayWidth) {
      this.setDisplaySize(visual.displayWidth, visual.displayWidth * (this.height / this.width))
    }
    this.setActive(true)
    this.setVisible(true)
    this.enableBody(true, x, y, true, true)

    if (visual.displayWidth) {
      // 图片外围包含不同数量的透明留白，碰撞体跟随可见鱼身边界。
      setVisualBody(this, visual, species.radius)
    } else {
      const bodyR = species.radius * 0.86
      this.body.setCircle(bodyR)
      this.body.setOffset(this.width / 2 - bodyR, this.height / 2 - bodyR)
      this.combatSize = species.combatSize || species.radius * 2
      this.combatHeight = this.combatSize * 0.62
    }
    this.body.setAllowGravity(false)

    const dir = x < this.scene.scale.width / 2 ? 1 : -1
    const speed = Phaser.Math.Between(species.speed[0], species.speed[1]) * speedScale
    this.speedScale = speedScale
    this.baseSpeed = speed
    this.dirX = dir
    applyFacing(this, dir, visual.baseFacing)
    this.setVelocity(dir * speed, 0)

    this.wavePhase = Math.random() * Math.PI * 2
    if (this.swimStyle === 'straight') {
      this.waveAmp = Phaser.Math.Between(5, 12)
      this.waveFreq = Phaser.Math.FloatBetween(0.55, 0.95)
      this.turnTimer = Number.POSITIVE_INFINITY
    } else if (this.swimStyle === 'blocker') {
      this.waveAmp = Phaser.Math.Between(10, 24)
      this.waveFreq = Phaser.Math.FloatBetween(0.45, 0.9)
      this.turnTimer = Phaser.Math.Between(2600, 4800)
    } else {
      this.waveAmp = species.tier >= 5
        ? Phaser.Math.Between(8, 20)
        : Phaser.Math.Between(18, 52)
      this.waveFreq = Phaser.Math.FloatBetween(0.7, 1.9)
      this.turnTimer = Phaser.Math.Between(1200, 3600)
    }
    this.setDepth(this.isBoss ? 185 : Math.round(species.radius))
    this.setAlpha(1)
    return this
  }

  swim(delta, movementScale = 1) {
    const sec = delta / 1000

    // 竖向正弦摆动，让直线游动看起来自然
    this.wavePhase += this.waveFreq * sec
    this.body.velocity.y = Math.sin(this.wavePhase) * this.waveAmp

    // Bosses commit to one pass across the screen; ordinary fish may turn.
    if (!this.isBoss && this.swimStyle !== 'straight') {
      this.turnTimer -= delta
      if (this.turnTimer <= 0) {
        const isBlocker = this.swimStyle === 'blocker'
        this.turnTimer = isBlocker
          ? Phaser.Math.Between(3000, 5200)
          : Phaser.Math.Between(1600, 4200)
        if (Math.random() < (isBlocker ? 0.12 : 0.35)) {
          this.dirX *= -1
          applyFacing(this, this.dirX, this.visualConfig.baseFacing)
        }
        const [lo, hi] = this.speciesData.speed
        this.baseSpeed = Phaser.Math.Between(lo, hi) * this.speedScale
      }
    }

    this.body.velocity.x = this.dirX * this.baseSpeed * movementScale

    // 贴到上下边界时软性回弹，避免鱼卡在边上抖动
    const h = this.scene.scale.height
    const halfHeight = (this.combatHeight || this.radius * 2) / 2
    if (this.y < halfHeight + 10) this.wavePhase = Math.PI * 0.5
    else if (this.y > h - halfHeight - 90) this.wavePhase = Math.PI * 1.5
  }

  isOffscreen() {
    const w = this.scene.scale.width
    const pad = Math.max(this.displayWidth || 0, this.displayHeight || 0) * 0.75 + 60
    return this.x < -pad || this.x > w + pad
  }

  recycle() {
    this.disableBody(true, true)
  }
}

function tierWeight(tier, level, bigFishScale) {
  if (tier === 0) return Math.max(3, 30 - level * 3.4)
  if (tier === 1) return 22
  if (tier === 2) return (14 + level * 1.8) * bigFishScale
  if (tier === 3) return (5 + level * 2.2) * bigFishScale
  if (tier === 4) return (1.8 + level * 1.55) * bigFishScale
  return (0.5 + level) * bigFishScale
}

function pickWeighted(candidates, level, bigFishScale, weightScale = 1) {
  if (candidates.length === 0) return SPECIES[0]

  const tierCounts = candidates.reduce((counts, species) => {
    counts.set(species.tier, (counts.get(species.tier) || 0) + 1)
    return counts
  }, new Map())
  const weights = candidates.map((species) =>
    tierWeight(species.tier, level, bigFishScale) * weightScale / tierCounts.get(species.tier)
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let roll = Math.random() * total
  for (let i = 0; i < candidates.length; i += 1) {
    roll -= weights[i]
    if (roll <= 0) return candidates[i]
  }
  return candidates[candidates.length - 1]
}

/**
 * 按当前等级抽取鱼种。前两形态的危险鱼使用显式概率，避免新增物种后
 * 因权重数量变化而悄悄放大开局压力。
 */
export function pickSpecies(level, bigFishScale, playerStage = 0, options = {}) {
  const normalizedOptions = typeof options === 'boolean'
    ? { allowEarlyThreat: options }
    : options
  const {
    allowEarlyThreat = true,
    forceEarlyThreat = false,
    earlyThreatRate = null
  } = normalizedOptions
  const normalMaxTier = Math.min(5, playerStage + 1)
  const threatTier = normalMaxTier + 1
  const safePool = SPECIES.filter((species) => species.tier <= normalMaxTier)
  const threatPool = playerStage < 4
    ? SPECIES.filter((species) => species.tier === threatTier)
    : []

  if (forceEarlyThreat && threatPool.length > 0) {
    return pickWeighted(threatPool, level, bigFishScale)
  }

  if (allowEarlyThreat && threatPool.length > 0 && Number.isFinite(earlyThreatRate)) {
    if (Math.random() < earlyThreatRate) {
      return pickWeighted(threatPool, level, bigFishScale)
    }
    return pickWeighted(safePool, level, bigFishScale)
  }

  if (allowEarlyThreat && threatPool.length > 0) {
    const candidates = [...safePool, ...threatPool]
    const threatKeys = new Set(threatPool.map((species) => species.key))
    const tierCounts = candidates.reduce((counts, species) => {
      counts.set(species.tier, (counts.get(species.tier) || 0) + 1)
      return counts
    }, new Map())
    const weights = candidates.map((species) => {
      const base = tierWeight(species.tier, level, bigFishScale) / tierCounts.get(species.tier)
      return threatKeys.has(species.key) ? base * 0.5 : base
    })
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    let roll = Math.random() * total
    for (let i = 0; i < candidates.length; i += 1) {
      roll -= weights[i]
      if (roll <= 0) return candidates[i]
    }
  }

  return pickWeighted(safePool, level, bigFishScale)
}
