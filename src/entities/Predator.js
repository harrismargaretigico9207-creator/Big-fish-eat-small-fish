import Phaser from 'phaser'
import { applyFacing, FISH_VISUALS, pickFishTexture } from '../assets.js'
import {
  createPredatorWarning,
  createSlowAura,
  spawnBossDashEffect
} from '../art/effects.js'

export default class Predator extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y, definition) {
    super(scene, x, y, `fish-${definition.key}`)
    this.threatKind = definition.key
    this.effectHandle = null
  }

  spawn(x, y, definition, speedScale, elapsed, playerY, forceVisibleMs) {
    this.definition = definition
    this.speciesData = definition
    this.speciesKey = definition.key
    this.threatKind = definition.key
    this.radius = definition.radius
    this.combatSize = definition.combatSize
    this.combatHeight = definition.combatHeight
    this.scoreValue = definition.score
    this.speedScale = speedScale
    this.dirX = x < this.scene.scale.width / 2 ? 1 : -1
    this.mode = definition.key === 'barracuda'
      ? 'telegraph'
      : definition.key === 'hammerhead' ? 'track' : 'drift'
    this.modeUntil = definition.key === 'barracuda'
      ? elapsed + definition.warningMs
      : Number.POSITIVE_INFINITY
    this.lockAt = definition.key === 'barracuda'
      ? this.modeUntil - definition.lockMs
      : Number.POSITIVE_INFINITY
    this.lockedY = playerY
    this.laneY = y
    this.expireAt = elapsed + (forceVisibleMs || definition.visibleMs)
    this.exitStartedAt = Number.POSITIVE_INFINITY
    this.contactCooldownUntil = 0
    this.lastEatAt = Number.NEGATIVE_INFINITY
    this.hasEntered = false
    this.wavePhase = Math.random() * Math.PI * 2
    this.clearEffect()

    const configuredVisual = FISH_VISUALS[definition.key]
    const generatedKey = configuredVisual?.keys?.find(
      (key) => key.startsWith('predator-') && this.scene.textures.exists(key)
    )
    const visual = generatedKey
      ? { ...configuredVisual, key: generatedKey }
      : pickFishTexture(this.scene, definition.key)
    this.visualConfig = visual
    this.setTexture(visual.key)
    this.setScale(1)
    const displayWidth = visual.displayWidth || definition.displayWidth
    this.setDisplaySize(
      displayWidth,
      displayWidth * (this.height / this.width)
    )
    this.setActive(true)
    this.setVisible(definition.key !== 'barracuda')
    this.enableBody(true, x, y, true, true)
    this.body.setAllowGravity(false)
    this.body.updateFromGameObject()

    const scaleX = Math.max(0.001, Math.abs(this.scaleX))
    const scaleY = Math.max(0.001, Math.abs(this.scaleY))
    this.body.setSize(
      definition.combatSize * 0.72 / scaleX,
      definition.combatHeight * 0.72 / scaleY,
      true
    )
    this.setDepth(176)
    this.setAlpha(1)
    this.setAngle(0)
    this.clearTint()
    applyFacing(this, this.dirX, visual.baseFacing || 'right')

    if (definition.key === 'barracuda') {
      this.setVelocity(0, 0)
      this.effectHandle = createPredatorWarning(this.scene, this.dirX, y)
    } else if (definition.key === 'hammerhead') {
      this.setVelocity(this.dirX * definition.speed[0] * speedScale, 0)
    } else {
      this.baseSpeed = Phaser.Math.Between(definition.speed[0], definition.speed[1]) * speedScale
      this.setVelocity(this.dirX * this.baseSpeed, 0)
      this.effectHandle = createSlowAura(
        this.scene,
        this,
        definition.slowRadius,
        definition.slowCoreRadius
      )
    }

    return this
  }

  updateThreat(player, delta, elapsed) {
    if (!this.active) return

    if (this.threatKind === 'barracuda') {
      this.updateBarracuda(player, elapsed)
    } else if (this.threatKind === 'hammerhead') {
      this.updateHammerhead(player, delta)
    } else {
      this.updateAnglerfish(delta, elapsed)
    }

    this.effectHandle?.update?.(this.y, elapsed >= this.lockAt)
    const entryPad = Math.max(30, this.displayWidth * 0.15)
    if (this.x >= -entryPad && this.x <= this.scene.scale.width + entryPad) {
      this.hasEntered = true
    }
  }

  updateBarracuda(player, elapsed) {
    if (this.mode === 'telegraph') {
      if (elapsed < this.lockAt) {
        const minY = this.combatHeight / 2 + 24
        const maxY = this.scene.scale.height - this.combatHeight / 2 - 88
        this.y = Phaser.Math.Clamp(
          Phaser.Math.Linear(this.y, player.y, 0.2),
          minY,
          maxY
        )
        this.lockedY = this.y
      } else {
        this.y = this.lockedY
      }

      this.setVelocity(0, 0)
      if (elapsed < this.modeUntil) return

      this.mode = 'dash'
      this.modeUntil = elapsed + Phaser.Math.Between(
        this.definition.dashDurationMs[0],
        this.definition.dashDurationMs[1]
      )
      this.setVisible(true)
      this.clearEffect()
      this.setVelocity(this.dirX * this.definition.speed[0] * this.speedScale, 0)
      spawnBossDashEffect(this.scene, this)
      return
    }

    if (this.mode === 'dash' && elapsed >= this.modeUntil) {
      this.mode = 'fatigue'
      this.modeUntil = elapsed + this.definition.fatigueDurationMs
      this.fatigueSpeed = Phaser.Math.Between(
        this.definition.fatigueSpeed[0],
        this.definition.fatigueSpeed[1]
      ) * this.speedScale
      this.setTint(0xa9bbc4)
    } else if (this.mode === 'fatigue' && elapsed >= this.modeUntil) {
      this.mode = 'exit'
      this.modeUntil = Number.POSITIVE_INFINITY
      this.setAlpha(1)
      this.setAngle(0)
      this.clearTint()
    }

    const speed = this.mode === 'fatigue'
      ? this.fatigueSpeed
      : this.definition.speed[0] * this.speedScale
    this.body.velocity.x = this.dirX * speed
    this.body.velocity.y = 0
    if (this.mode === 'fatigue') {
      this.setAlpha(0.72 + Math.sin(elapsed * 0.024) * 0.16)
      this.setAngle(Math.sin(elapsed * 0.018) * 3)
    }
  }

  updateHammerhead(player, delta) {
    const speed = this.definition.speed[0] * this.speedScale
    const trackingCap = this.definition.trackingSpeed * this.speedScale
    const targetVy = Phaser.Math.Clamp((player.y - this.y) * 1.15, -trackingCap, trackingCap)
    const steering = 1 - Math.pow(0.001, delta / 1000)
    this.body.velocity.x = this.dirX * speed
    this.body.velocity.y = Phaser.Math.Linear(this.body.velocity.y, targetVy, steering)
    const tilt = Phaser.Math.Clamp(this.body.velocity.y * 0.035, -10, 10)
    this.angle = this.flipX ? -tilt : tilt
  }

  updateAnglerfish(delta, elapsed) {
    if (this.mode === 'drift' && elapsed >= this.expireAt) {
      this.mode = 'exit'
      this.exitStartedAt = elapsed
      this.effectHandle?.setUrgent?.(true)
    }

    this.wavePhase += delta * 0.0013
    const speed = this.mode === 'exit'
      ? this.definition.exitSpeed * this.speedScale
      : this.baseSpeed
    this.body.velocity.x = this.dirX * speed
    const laneCorrection = Phaser.Math.Clamp((this.laneY - this.y) * 1.05, -26, 26)
    this.body.velocity.y = this.mode === 'exit'
      ? 0
      : Phaser.Math.Clamp(Math.sin(this.wavePhase) * 22 + laneCorrection, -34, 34)

    if (this.mode === 'exit') {
      const bright = Math.floor((elapsed - this.exitStartedAt) / 140) % 2 === 0
      this.setAlpha(bright ? 1 : 0.58)
      if (bright) this.setTint(0xb6fbff)
      else this.clearTint()
    }

  }

  shouldRecycle(elapsed) {
    if (!this.active) return false
    if (this.threatKind !== 'anglerfish' && elapsed >= this.expireAt) return true
    if (this.mode === 'telegraph' || !this.hasEntered) return false

    const pad = this.displayWidth * 0.65 + 60
    return this.x < -pad || this.x > this.scene.scale.width + pad
  }

  isSlowing(player) {
    return this.getSlowScale(player) < 1
  }

  getSlowScale(player) {
    if (!this.active || this.threatKind !== 'anglerfish') return 1
    const distance = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y)
    const outer = this.definition.slowRadius
    const core = this.definition.slowCoreRadius
    if (distance >= outer) return 1
    if (distance <= core) return this.definition.slowScale
    const progress = (distance - core) / Math.max(1, outer - core)
    return Phaser.Math.Linear(this.definition.slowScale, 1, progress)
  }

  clearEffect() {
    this.effectHandle?.destroy?.()
    this.effectHandle = null
  }

  recycle() {
    this.clearEffect()
    this.mode = 'inactive'
    this.modeUntil = Number.POSITIVE_INFINITY
    this.lockAt = Number.POSITIVE_INFINITY
    this.expireAt = 0
    this.exitStartedAt = Number.POSITIVE_INFINITY
    this.contactCooldownUntil = 0
    this.hasEntered = false
    this.laneY = null
    this.setVelocity(0, 0)
    this.setAngle(0)
    this.setAlpha(1)
    this.clearTint()
    this.disableBody(true, true)
  }
}
