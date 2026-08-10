import Phaser from 'phaser'
import { ASSET_KEYS } from '../assets.js'

function addEffect(scene, key, x, y, options = {}) {
  if (!scene.textures.exists(key)) return null

  const image = scene.add.image(x, y, key)
  const width = options.width || 100
  const naturalRatio = image.height / image.width
  image
    .setDisplaySize(width, width * naturalRatio)
    .setDepth(options.depth ?? 220)
    .setAlpha(options.alpha ?? 1)
    .setBlendMode(options.blendMode ?? Phaser.BlendModes.ADD)

  const startX = image.scaleX * (options.startScale ?? 0.55)
  const startY = image.scaleY * (options.startScale ?? 0.55)
  const endX = image.scaleX * (options.endScale ?? 1.15)
  const endY = image.scaleY * (options.endScale ?? 1.15)
  image.setScale(startX, startY)

  scene.tweens.add({
    targets: image,
    scaleX: endX,
    scaleY: endY,
    alpha: 0,
    angle: options.angle ?? 0,
    duration: options.duration || 420,
    ease: options.ease || 'Sine.easeOut',
    onComplete: () => image.destroy()
  })
  return image
}

export function spawnEatEffect(scene, x, y) {
  const splash = addEffect(scene, ASSET_KEYS.effects.splash, x, y, {
    width: 105,
    startScale: 0.45,
    endScale: 1.05,
    duration: 330,
    alpha: 0.7
  })
  const sparkle = addEffect(scene, ASSET_KEYS.effects.eat, x, y, {
    width: 125,
    startScale: 0.35,
    endScale: 1.1,
    duration: 420,
    angle: Phaser.Math.Between(-18, 18)
  })
  return !!(splash || sparkle)
}

export function spawnBossDashEffect(scene, target) {
  const direction = target.dirX || 1
  const trailX = target.x - direction * (target.combatSize || target.displayWidth) * 0.32
  const trail = addEffect(scene, ASSET_KEYS.effects.bubbleTrail, trailX, target.y, {
    width: Math.max(320, target.displayWidth * 0.72),
    startScale: 0.5,
    endScale: 1.22,
    duration: 780,
    alpha: 0.62,
    depth: 178,
    angle: direction * 12
  })
  const swirl = addEffect(scene, ASSET_KEYS.effects.swirl, trailX, target.y, {
    width: Math.max(260, target.displayWidth * 0.5),
    startScale: 0.42,
    endScale: 1.35,
    duration: 820,
    alpha: 0.58,
    depth: 179,
    angle: direction * 38
  })
  return !!(trail || swirl)
}

export function createPredatorWarning(scene, direction, y) {
  const graphics = scene.add.graphics().setDepth(187)

  const update = (nextY, locked = false) => {
    if (!graphics.active) return
    const width = scene.scale.width
    const edgeX = direction > 0 ? 22 : width - 22
    const pulse = 0.55 + Math.sin(scene.time.now * 0.025) * 0.2
    graphics.clear()
    graphics.lineStyle(locked ? 4 : 2, 0xff6b6b, locked ? 0.9 : pulse)
    graphics.lineBetween(0, nextY, width, nextY)
    graphics.fillStyle(0xff6b6b, locked ? 0.95 : 0.72)
    if (direction > 0) {
      graphics.fillTriangle(edgeX - 14, nextY - 18, edgeX - 14, nextY + 18, edgeX + 15, nextY)
    } else {
      graphics.fillTriangle(edgeX + 14, nextY - 18, edgeX + 14, nextY + 18, edgeX - 15, nextY)
    }
  }

  update(y, false)
  return {
    graphics,
    update,
    destroy() {
      if (graphics.active) graphics.destroy()
    }
  }
}

export function createSlowAura(scene, target, outerRadius, coreRadius = outerRadius * 0.72) {
  const outerAura = scene.add
    .circle(target.x, target.y, outerRadius, 0x54e1e8, 0.045)
    .setStrokeStyle(3, 0x72f1f5, 0.38)
    .setDepth(112)
    .setBlendMode(Phaser.BlendModes.ADD)
  const coreAura = scene.add
    .circle(target.x, target.y, coreRadius, 0x72f1f5, 0.075)
    .setStrokeStyle(2, 0xb6fbff, 0.34)
    .setDepth(113)
    .setBlendMode(Phaser.BlendModes.ADD)

  const outerTween = scene.tweens.add({
    targets: outerAura,
    alpha: { from: 0.34, to: 0.13 },
    scale: { from: 0.96, to: 1.05 },
    duration: 1050,
    yoyo: true,
    repeat: -1
  })
  const coreTween = scene.tweens.add({
    targets: coreAura,
    alpha: { from: 0.4, to: 0.18 },
    scale: { from: 0.98, to: 1.035 },
    duration: 760,
    yoyo: true,
    repeat: -1
  })
  let urgent = false

  return {
    aura: outerAura,
    core: coreAura,
    update() {
      if (!target.active) return
      if (outerAura.active) outerAura.setPosition(target.x, target.y)
      if (coreAura.active) coreAura.setPosition(target.x, target.y)
      if (urgent) {
        const bright = Math.floor(scene.time.now / 140) % 2 === 0
        outerAura.setStrokeStyle(bright ? 6 : 3, 0xb6fbff, bright ? 0.82 : 0.38)
        coreAura.setFillStyle(0x9ff8ff, bright ? 0.16 : 0.06)
      }
    },
    setUrgent(value) {
      urgent = !!value
      if (!urgent) {
        outerAura.setStrokeStyle(3, 0x72f1f5, 0.38)
        coreAura.setFillStyle(0x72f1f5, 0.075)
      }
    },
    destroy() {
      outerTween.stop()
      coreTween.stop()
      if (outerAura.active) outerAura.destroy()
      if (coreAura.active) coreAura.destroy()
    }
  }
}

export function spawnGrowthEffect(scene, target) {
  return addEffect(scene, ASSET_KEYS.effects.growth, target.x, target.y, {
    width: Math.max(150, target.displayWidth * 1.65),
    startScale: 0.55,
    endScale: 1.12,
    duration: 620,
    depth: 190
  })
}

export function spawnHitEffect(scene, x, y, strong = false) {
  return addEffect(scene, strong ? ASSET_KEYS.effects.hitStrong : ASSET_KEYS.effects.hit, x, y, {
    width: strong ? 190 : 125,
    startScale: 0.45,
    endScale: strong ? 1.35 : 1.05,
    duration: strong ? 520 : 340,
    angle: Phaser.Math.Between(-24, 24)
  })
}

export function spawnInvincibleEffect(scene, target, duration) {
  const key = ASSET_KEYS.effects.invincible
  if (!scene.textures.exists(key)) return null

  const ring = scene.add.image(target.x, target.y, key).setDepth(195).setBlendMode(Phaser.BlendModes.ADD)
  const width = Math.max(150, target.displayWidth * 1.45)
  ring.setDisplaySize(width, width * (ring.height / ring.width)).setAlpha(0.78)

  const follow = () => {
    if (target.active) ring.setPosition(target.x, target.y)
  }
  const cleanup = () => {
    scene.events.off('update', follow)
    if (ring.active) ring.destroy()
  }
  scene.events.on('update', follow)
  scene.events.once('shutdown', cleanup)
  scene.tweens.add({
    targets: ring,
    alpha: { from: 0.78, to: 0.24 },
    angle: 25,
    duration: 320,
    yoyo: true,
    repeat: Math.max(0, Math.floor(duration / 640) - 1)
  })
  scene.time.delayedCall(duration, cleanup)
  return ring
}

export function spawnScoreBurst(scene, x, y) {
  return addEffect(scene, ASSET_KEYS.effects.scoreBurst, x, y, {
    width: 310,
    startScale: 0.5,
    endScale: 1.08,
    duration: 900,
    depth: 1.5,
    alpha: 0.72
  })
}
