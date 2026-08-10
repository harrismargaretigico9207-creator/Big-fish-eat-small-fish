import Phaser from 'phaser'
import {
  SCENE_KEYS, DIFFICULTY, RAMP, EAT_MARGIN, DANGER_MARGIN, GREAT_WHITE,
  BOSS_SCHEDULE, PREDATORS, PREDATOR_SCHEDULE
} from '../config.js'
import { buildBackground, buildAmbientBubbles } from '../art/background.js'
import Fish, { pickSpecies } from '../entities/Fish.js'
import Player from '../entities/Player.js'
import Predator from '../entities/Predator.js'
import { save } from '../save.js'
import { sfx } from '../audio.js'
import HUD from '../hud.js'
import { ASSET_KEYS } from '../assets.js'
import {
  spawnBossDashEffect, spawnEatEffect, spawnGrowthEffect, spawnHitEffect, spawnInvincibleEffect
} from '../art/effects.js'

export default class Game extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.GAME)
  }

  create() {
    const w = this.scale.width
    const h = this.scale.height

    this.diff = DIFFICULTY[save.settings.difficulty] || DIFFICULTY.normal
    this.score = 0
    this.lives = this.diff.lives
    this.level = 1
    this.elapsed = 0
    this.eaten = 0
    this.spawnAcc = 0
    this.isOver = false
    this.victory = false
    this.boss = null
    this.bossStageIndex = -1
    this.bossNextSpawnAt = Number.POSITIVE_INFINITY
    this.bossVisibleUntil = 0
    this.bossDashAt = Number.POSITIVE_INFINITY
    this.bossDashUntil = 0
    this.bossHasDashed = false
    this.bossLastEatAt = Number.NEGATIVE_INFINITY
    this.predatorStageIndex = -1
    this.predatorNextSpawnAt = Number.POSITIVE_INFINITY
    this.predatorLastKind = null
    this.pendingAnglerSpawnAt = Number.POSITIVE_INFINITY
    this.pendingAnglerAnchorY = null
    this.pendingAnglerAnchorDir = null

    // 世界底部留 70px 给沙地，玩家不会游进沙子里
    this.physics.world.setBounds(0, 0, w, h - 70)

    this.background = buildBackground(this, {
      key: ASSET_KEYS.backgrounds.game,
      decorations: true
    })
    this.bubbles = buildAmbientBubbles(this, 20)

    this.fishGroup = this.physics.add.group({
      classType: Fish,
      runChildUpdate: false,
      maxSize: RAMP.maxFish
    })

    this.bossGroup = this.physics.add.group({
      classType: Fish,
      runChildUpdate: false,
      maxSize: 1
    })

    this.predatorGroup = this.physics.add.group({
      classType: Predator,
      runChildUpdate: false,
      maxSize: 5
    })

    this.player = new Player(this, w * 0.3, h * 0.5)
    // Keep one pooled boss object ready, but do not show it before the fourth
    // player form. Its schedule is controlled by evolution stages below.
    this.prepareBoss()
    this.preparePredators()
    this.updateBossScheduleForStage(this.player.stageIndex, true)
    this.updatePredatorScheduleForStage(this.player.stageIndex, true)

    this.physics.add.overlap(this.player, this.fishGroup, this.onTouch, undefined, this)
    this.physics.add.overlap(this.player, this.bossGroup, this.onTouch, undefined, this)
    this.physics.add.overlap(this.player, this.predatorGroup, this.onPredatorTouch, undefined, this)
    this.physics.add.overlap(this.bossGroup, this.fishGroup, this.onBossEatFish, undefined, this)
    this.physics.add.overlap(this.predatorGroup, this.fishGroup, this.onPredatorEatFish, undefined, this)

    this.hud = new HUD(this)
    this.hud.setScore(0)
    this.hud.setLives(this.lives)
    this.hud.setLevel(this.level)
    this.hud.setHigh(save.highScore)
    this.hud.setNextTierHint(this.player, this.score)

    this.setupInput()

    // 开局危险鱼按难度给定精确预算，其余初始鱼不参与危险抽样。
    const [initialThreatMin, initialThreatMax] = this.diff.initialThreats
    const initialThreatCount = Phaser.Math.Between(initialThreatMin, initialThreatMax)
    const threatSlots = new Set(
      Phaser.Utils.Array.Shuffle([0, 1, 2, 3, 4, 5]).slice(0, initialThreatCount)
    )
    for (let i = 0; i < 6; i += 1) this.spawnFish(true, threatSlots.has(i))

    this.cameras.main.fadeIn(260, 2, 18, 30)
  }

  setupInput() {
    const pause = () => {
      if (!this.isOver) this.pauseGame()
    }
    this.input.keyboard.on('keydown-ESC', pause)
    this.input.keyboard.on('keydown-P', pause)

    // 窗口失焦自动暂停，切出去不会被偷袭
    if (!window.__smokeTest) this.game.events.on(Phaser.Core.Events.BLUR, pause)
    this.events.once('shutdown', () => {
      if (!window.__smokeTest) this.game.events.off(Phaser.Core.Events.BLUR, pause)
    })
  }

  pauseGame() {
    if (this.scene.isPaused(SCENE_KEYS.GAME)) return
    this.scene.pause()
    this.scene.launch(SCENE_KEYS.PAUSE, { score: this.score, level: this.level })
  }

  spawnFish(initial = false, forceEarlyThreat = false) {
    if (this.fishGroup.countActive(true) >= RAMP.maxFish) return

    const playerSize = this.player.combatSize || this.player.radius * 2
    const activeThreats = this.fishGroup.getChildren().filter((fish) =>
      fish.active && (fish.combatSize || fish.radius * 2) >= playerSize * DANGER_MARGIN
    ).length
    const isEarlyStage = this.player.stageIndex < 2
    const earlyThreatCap = isEarlyStage ? this.diff.earlyThreatCap : 3
    const shouldForceEarlyThreat = forceEarlyThreat && activeThreats < earlyThreatCap
    const allowEarlyThreat = shouldForceEarlyThreat || (!initial && activeThreats < earlyThreatCap)
    const species = pickSpecies(
      this.level,
      this.diff.bigFishScale,
      this.player.stageIndex,
      {
        allowEarlyThreat,
        forceEarlyThreat: shouldForceEarlyThreat,
        earlyThreatRate: isEarlyStage ? this.diff.earlyThreatRate : null
      }
    )
    const h = this.scale.height
    const w = this.scale.width

    const fromLeft = Math.random() < 0.5
    let x
    let y

    const speciesSize = species.combatSize || species.radius * 2
    const isThreat = speciesSize >= playerSize * DANGER_MARGIN
    const minSpawnY = isThreat ? Math.max(species.radius + 20, 140) : species.radius + 20
    const maxSpawnY = h - species.radius - 90
    if (initial && isThreat) {
      const margin = Math.max(species.radius * 2, speciesSize * 0.52)
      const minDistance = 400
      const leftMax = Math.floor(this.player.x - minDistance)
      const rightMin = Math.ceil(this.player.x + minDistance)
      const canUseLeft = leftMax >= margin
      const canUseRight = rightMin <= w - margin
      const useLeft = canUseLeft && (!canUseRight || Math.random() < 0.5)
      x = useLeft
        ? Phaser.Math.Between(Math.ceil(margin), leftMax)
        : Phaser.Math.Between(rightMin, Math.max(rightMin, Math.floor(w - margin)))
      y = Phaser.Math.Between(minSpawnY, maxSpawnY)
    } else if (initial) {
      const safeDistance = species.radius + this.player.radius + 120
      for (let attempt = 0; attempt < 12; attempt += 1) {
        x = Phaser.Math.Between(species.radius * 2, w - species.radius * 2)
        y = Phaser.Math.Between(minSpawnY, maxSpawnY)
        if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) >= safeDistance) break
      }
    } else {
      const spawnPadding = Math.max(species.radius * 2, speciesSize * 0.55)
      x = fromLeft ? -spawnPadding : w + spawnPadding
      y = Phaser.Math.Between(minSpawnY, maxSpawnY)
    }

    let fish = this.fishGroup.getFirstDead(false)
    if (!fish) {
      fish = new Fish(this, x, y, species)
      this.fishGroup.add(fish, true)
    }
    fish.spawn(x, y, species, this.diff.speedScale * (1 + (this.level - 1) * RAMP.speedPerLevel))
    return fish
  }

  prepareBoss() {
    const x = this.scale.width + GREAT_WHITE.combatSize
    const boss = new Fish(this, x, this.scale.height / 2, GREAT_WHITE)
    this.bossGroup.add(boss, true)
    boss.spawn(x, this.scale.height / 2, GREAT_WHITE, this.diff.speedScale)
    boss.recycle()
    this.boss = boss
  }

  preparePredators() {
    const poolKinds = ['barracuda', 'barracuda', 'hammerhead', 'anglerfish', 'anglerfish']
    const x = this.scale.width + 500
    poolKinds.forEach((kind) => {
      const predator = new Predator(this, x, this.scale.height / 2, PREDATORS[kind])
      this.predatorGroup.add(predator, true)
      predator.recycle()
    })
  }

  bossDelay(range) {
    return Phaser.Math.Between(range[0], range[1])
  }

  predatorDelay(range) {
    const levelBoost = 1 + Math.min(0.15, Math.max(0, this.level - 1) * 0.02)
    return Math.max(900, Math.round(this.bossDelay(range) * this.diff.spawnScale / levelBoost))
  }

  getActivePredators() {
    return this.predatorGroup.getChildren().filter((predator) => predator.active)
  }

  updatePredatorScheduleForStage(stageIndex, entering = false) {
    const schedule = PREDATOR_SCHEDULE[stageIndex]
    if (!schedule) {
      this.predatorStageIndex = stageIndex
      this.predatorNextSpawnAt = Number.POSITIVE_INFINITY
      this.despawnAllPredators()
      return
    }

    if (entering || this.predatorStageIndex !== stageIndex) {
      this.predatorStageIndex = stageIndex
      this.predatorNextSpawnAt = this.elapsed + this.predatorDelay(schedule.firstDelay)
    }
  }

  choosePredatorKind(schedule) {
    let available = schedule.kinds.filter((kind) => {
      const definition = PREDATORS[kind]
      const activeOfKind = this.getActivePredators().filter((predator) => predator.threatKind === kind).length
      if (kind === 'anglerfish' && activeOfKind > 0) return false
      const hasPooledObject = this.predatorGroup.getChildren().some(
        (predator) => !predator.active && predator.threatKind === kind
      )
      return activeOfKind < definition.maxActive && hasPooledObject
    })

    if (available.length > 1 && available.includes(this.predatorLastKind)) {
      available = available.filter((kind) => kind !== this.predatorLastKind)
    }
    return available.length > 0 ? Phaser.Utils.Array.GetRandom(available) : null
  }

  doubleAnglerChance() {
    let chance = 0
    if (this.level >= 8) chance = 0.24
    else if (this.level >= 6) chance = 0.16
    else if (this.level >= 4) chance = 0.08
    if (chance > 0 && this.diff.key === 'hard') chance += 0.05
    return Math.min(0.3, chance)
  }

  scheduleSecondAngler(predator) {
    const chance = this.doubleAnglerChance()
    if (chance <= 0 || Math.random() >= chance) return
    this.pendingAnglerSpawnAt = this.elapsed + Phaser.Math.Between(1500, 2500)
    this.pendingAnglerAnchorY = predator.y
    this.pendingAnglerAnchorDir = predator.dirX
  }

  maybeSpawnSecondAngler() {
    if (this.elapsed < this.pendingAnglerSpawnAt) return

    const anchor = this.getActivePredators().find(
      (predator) => predator.threatKind === 'anglerfish'
    )
    const avoidY = anchor?.y ?? this.pendingAnglerAnchorY
    const anchorDir = anchor?.dirX ?? this.pendingAnglerAnchorDir
    this.pendingAnglerSpawnAt = Number.POSITIVE_INFINITY
    this.pendingAnglerAnchorY = null
    this.pendingAnglerAnchorDir = null
    if (!anchor || this.boss?.active) return

    this.spawnPredator('anglerfish', undefined, {
      paired: true,
      ignoreScheduleCap: true,
      avoidY,
      fromLeft: anchorDir < 0
    })
  }

  spawnPredator(kind, forceVisibleMs, options = {}) {
    const schedule = PREDATOR_SCHEDULE[this.player.stageIndex]
    const definition = PREDATORS[kind]
    if (!schedule || !definition || !schedule.kinds.includes(kind) || this.isOver) return false
    const activePredators = this.getActivePredators()
    const activeCap = options.ignoreScheduleCap && kind === 'anglerfish'
      ? Math.max(2, schedule.maxActive)
      : schedule.maxActive
    if (this.boss?.active || activePredators.length >= activeCap) return false

    const activeOfKind = activePredators.filter((predator) => predator.threatKind === kind).length
    if (activeOfKind >= definition.maxActive) return false

    const predator = this.predatorGroup.getChildren().find(
      (candidate) => !candidate.active && candidate.threatKind === kind
    )
    if (!predator) return false

    const fromLeft = typeof options.fromLeft === 'boolean'
      ? options.fromLeft
      : Math.random() < 0.5
    const padding = definition.displayWidth * 0.62
    const x = fromLeft ? -padding : this.scale.width + padding
    const verticalRadius = definition.combatHeight / 2
    const minY = verticalRadius + 30
    const maxY = this.scale.height - verticalRadius - 90
    let targetY
    if (kind === 'barracuda') {
      targetY = this.player.y
    } else if (kind === 'anglerfish' && Number.isFinite(options.avoidY)) {
      targetY = Math.abs(options.avoidY - minY) > Math.abs(options.avoidY - maxY)
        ? minY
        : maxY
    } else {
      targetY = Phaser.Math.Between(Math.ceil(minY), Math.max(Math.ceil(minY), Math.floor(maxY)))
    }
    const y = Phaser.Math.Clamp(targetY, minY, maxY)
    const levelSpeed = 1 + Math.min(0.2, Math.max(0, this.level - 1) * RAMP.speedPerLevel)

    predator.spawn(
      x,
      y,
      definition,
      this.diff.speedScale * levelSpeed,
      this.elapsed,
      this.player.y,
      forceVisibleMs
    )
    this.predatorLastKind = kind
    if (!options.paired) {
      this.predatorNextSpawnAt = this.elapsed + this.predatorDelay(schedule.cooldown)
    }
    if (kind === 'anglerfish' && activeOfKind === 0 && !options.paired) {
      this.scheduleSecondAngler(predator)
    }
    this.hud?.banner(options.paired ? '双重光域：第二只鮟鱇鱼出现' : `特殊威胁：${definition.label}`)
    return true
  }

  maybeSpawnPredator() {
    this.maybeSpawnSecondAngler()
    const schedule = PREDATOR_SCHEDULE[this.player.stageIndex]
    if (!schedule || this.elapsed < this.predatorNextSpawnAt) return

    const bossSoon = Number.isFinite(this.bossNextSpawnAt)
      && this.bossNextSpawnAt - this.elapsed <= 1500
    if (this.boss?.active || bossSoon) {
      this.predatorNextSpawnAt = this.elapsed + 1500
      return
    }

    if (this.getActivePredators().length >= schedule.maxActive) {
      this.predatorNextSpawnAt = this.elapsed + 600
      return
    }

    const kind = this.choosePredatorKind(schedule)
    if (!kind || !this.spawnPredator(kind)) {
      this.predatorNextSpawnAt = this.elapsed + 1000
    }
  }

  despawnAllPredators() {
    if (!this.predatorGroup) return
    this.pendingAnglerSpawnAt = Number.POSITIVE_INFINITY
    this.pendingAnglerAnchorY = null
    this.pendingAnglerAnchorDir = null
    this.predatorGroup.getChildren().forEach((predator) => {
      if (predator.active) predator.recycle()
    })
    this.player?.setMovementScale(1)
  }

  updateBossScheduleForStage(stageIndex, entering = false) {
    const schedule = BOSS_SCHEDULE[stageIndex]
    if (!schedule) {
      this.bossStageIndex = stageIndex
      this.bossNextSpawnAt = Number.POSITIVE_INFINITY
      if (this.boss?.active) this.boss.recycle()
      this.bossVisibleUntil = 0
      this.bossDashAt = Number.POSITIVE_INFINITY
      this.bossDashUntil = 0
      this.bossHasDashed = false
      return
    }

    if (entering || this.bossStageIndex !== stageIndex) {
      this.bossStageIndex = stageIndex
      this.bossNextSpawnAt = this.elapsed + this.bossDelay(schedule.firstDelay)
    }
  }

  spawnBoss(forceVisibleMs) {
    const schedule = BOSS_SCHEDULE[this.player.stageIndex]
    if (!schedule || this.isOver || this.boss?.active || this.getActivePredators().length > 0) return false

    const fromLeft = Math.random() < 0.5
    const padding = Math.ceil(GREAT_WHITE.combatSize * 0.7)
    const x = fromLeft ? -padding : this.scale.width + padding
    const halfHeight = (this.boss.combatHeight || GREAT_WHITE.radius * 2) / 2
    const minY = halfHeight + 96
    const maxY = this.scale.height - halfHeight - 90
    const y = Phaser.Math.Between(minY, Math.max(minY, maxY))

    this.boss.spawn(
      x,
      y,
      GREAT_WHITE,
      this.diff.speedScale * schedule.speedScale
    )
    this.bossVisibleUntil = this.elapsed + (forceVisibleMs || schedule.visibleMs)
    this.bossDashAt = this.elapsed + this.bossDelay(GREAT_WHITE.dashDelay)
    this.bossDashUntil = 0
    this.bossHasDashed = false
    this.bossLastEatAt = Number.NEGATIVE_INFINITY
    this.bossNextSpawnAt = Number.POSITIVE_INFINITY
    this.hud?.banner('深海警报：大白鲨出没')
    return true
  }

  despawnBoss() {
    if (this.boss?.active) this.boss.recycle()
    const schedule = BOSS_SCHEDULE[this.player.stageIndex]
    this.bossVisibleUntil = 0
    this.bossDashAt = Number.POSITIVE_INFINITY
    this.bossDashUntil = 0
    this.bossHasDashed = false
    this.bossNextSpawnAt = schedule
      ? this.elapsed + this.bossDelay(schedule.cooldown)
      : Number.POSITIVE_INFINITY
  }

  maybeSpawnBoss() {
    if (this.boss?.active || this.elapsed < this.bossNextSpawnAt) return
    if (this.getActivePredators().length > 0) {
      this.bossNextSpawnAt = this.elapsed + 1500
      return
    }
    this.spawnBoss()
  }

  // Compatibility hook retained for diagnostics: leaving the screen now starts
  // a stage-dependent cooldown instead of immediately looping the shark.
  resetBossAtEdge() {
    if (!this.boss || this.isOver) return
    this.despawnBoss()
  }

  updateBossDash() {
    if (!this.boss?.active) return 1

    if (!this.bossHasDashed && this.elapsed >= this.bossDashAt) {
      this.bossHasDashed = true
      this.bossDashUntil = this.elapsed + GREAT_WHITE.dashDurationMs
      sfx.bossDash()
      spawnBossDashEffect(this, this.boss)
      this.cameras.main.shake(180, 0.007)
      this.hud?.banner('大白鲨发起冲刺')
    }

    return this.elapsed < this.bossDashUntil ? GREAT_WHITE.dashMultiplier : 1
  }

  onBossEatFish(boss, fish) {
    if (this.isOver || !boss.active || !fish.active || fish.isBoss) return

    const { x, y } = fish
    const color = fish.speciesData.color
    const tier = fish.speciesData.tier
    fish.recycle()
    this.spawnEatBurst(x, y, color)

    if (this.elapsed - this.bossLastEatAt >= 180) {
      this.bossLastEatAt = this.elapsed
      sfx.eat(Math.max(2, tier))
    }
  }

  onPredatorEatFish(predator, fish) {
    if (this.isOver || !predator.active || !fish.active || predator.mode === 'telegraph') return
    const fishSize = fish.combatSize || fish.radius * 2
    if (fishSize > predator.combatSize * EAT_MARGIN) return

    const { x, y } = fish
    const color = fish.speciesData.color
    const tier = fish.speciesData.tier
    fish.recycle()
    this.spawnEatBurst(x, y, color)

    if (this.elapsed - predator.lastEatAt >= 240) {
      predator.lastEatAt = this.elapsed
      sfx.eat(Math.max(2, tier))
    }
  }

  canEatBarracuda(player, predator) {
    if (player.stageIndex >= 5) return true
    if (player.stageIndex !== 4 || predator.mode !== 'fatigue') return false

    const direction = predator.dirX || 1
    const alongHeading = (player.x - predator.x) * direction
    const behind = alongHeading <= -Math.max(22, predator.combatSize * 0.08)
    const sameFacing = player.facingDirection === direction
    const chasing = player.body.velocity.x * direction >= 40
    return behind && sameFacing && chasing
  }

  onPredatorTouch(player, predator) {
    if (this.isOver || !predator.active || predator.mode === 'telegraph') return
    if (this.elapsed < predator.contactCooldownUntil) return

    const canEat = predator.threatKind === 'barracuda'
      ? this.canEatBarracuda(player, predator)
      : player.stageIndex >= predator.definition.edibleFromStage
    if (canEat) {
      const wasAnglerfish = predator.threatKind === 'anglerfish'
      this.eatFish(predator)
      if (wasAnglerfish) player.setMovementScale(1)
      return
    }

    predator.contactCooldownUntil = this.elapsed + 1800
    this.hitByFish(predator)
    if (predator.threatKind === 'barracuda' && predator.active) predator.recycle()
  }

  onTouch(player, fish) {
    if (this.isOver || !fish.active) return

    if (fish.isBoss) {
      if (player.canEatBoss) this.eatBoss(fish)
      else this.hitByFish(fish)
      return
    }

    // Compare the same visible-body metric used for rendering and hitboxes.
    // Close sizes remain neutral so a transparent tail cannot decide the hit.
    const playerSize = player.combatSize || player.radius * 2
    const fishSize = fish.combatSize || fish.radius * 2
    if (fishSize <= playerSize * EAT_MARGIN) {
      this.eatFish(fish)
    } else if (fishSize >= playerSize * DANGER_MARGIN) {
      this.hitByFish(fish)
    }
  }

  eatFish(fish) {
    const gained = fish.scoreValue
    this.score += gained
    this.eaten += 1

    this.spawnEatBurst(fish.x, fish.y, fish.speciesData.color)
    this.hud.floatText(fish.x, fish.y, `+${gained}`, '#ffd166')
    fish.recycle()

    sfx.eat(fish.speciesData.tier)
    if (this.player.growTo(this.score)) {
      this.updateBossScheduleForStage(this.player.stageIndex, true)
      this.updatePredatorScheduleForStage(this.player.stageIndex, true)
      sfx.grow()
      spawnGrowthEffect(this, this.player)
      this.hud.banner(
        this.player.canEatBoss
          ? '最终形态！现在可以吞噬大白鲨'
          : `进化为形态 ${this.player.stageIndex + 1}`
      )
    }

    this.hud.setScore(this.score)
    this.hud.setNextTierHint(this.player, this.score)
  }

  eatBoss(boss) {
    const x = boss.x
    const y = boss.y
    this.score += boss.scoreValue
    this.eaten += 1
    this.victory = true

    this.spawnEatBurst(x, y, boss.speciesData.color)
    spawnGrowthEffect(this, this.player)
    this.hud.floatText(x, y, `+${boss.scoreValue}`, '#8ce99a')
    this.hud.setScore(this.score)
    boss.recycle()

    this.winGame()
  }

  hitByFish(fish) {
    if (this.player.isInvincible) return

    this.lives -= 1
    this.hud.setLives(this.lives)
    sfx.hurt()

    this.cameras.main.shake(220, 0.012)
    this.cameras.main.flash(180, 120, 20, 30)
    this.hud.floatText(this.player.x, this.player.y - 30, '-1', '#ff6b6b')
    spawnHitEffect(this, this.player.x, this.player.y)

    if (this.lives <= 0) {
      this.gameOver(fish)
      return
    }

    this.player.makeInvincible(this.time.now)
    spawnInvincibleEffect(this, this.player, this.player.invincibleUntil - this.time.now)
    // 被咬后弹开，给玩家逃生空间
    const away = new Phaser.Math.Vector2(this.player.x - fish.x, this.player.y - fish.y)
      .normalize()
      .scale(260)
    this.player.body.setVelocity(away.x, away.y)
  }

  spawnEatBurst(x, y, color) {
    if (spawnEatEffect(this, x, y)) return

    const p = this.add.particles(x, y, 'spark', {
      speed: { min: 40, max: 160 },
      lifespan: 380,
      quantity: 10,
      scale: { start: 0.5, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: color,
      emitting: false
    })
    p.setDepth(210)
    p.explode(10)
    this.time.delayedCall(500, () => p.destroy())
  }

  async gameOver() {
    this.isOver = true
    this.despawnAllPredators()
    this.physics.pause()
    sfx.gameOver()

    this.player.setTint(0x8899aa)
    this.cameras.main.shake(320, 0.016)
    spawnHitEffect(this, this.player.x, this.player.y, true)

    const result = await save.submitScore(this.score)
    if (result.isNewRecord) sfx.record()

    this.time.delayedCall(700, () => {
      this.scene.launch(SCENE_KEYS.RESULT, {
        score: this.score,
        eaten: this.eaten,
        level: this.level,
        seconds: Math.floor(this.elapsed / 1000),
        highScore: result.highScore,
        isNewRecord: result.isNewRecord,
        victory: false
      })
      this.scene.pause()
    })
  }

  async winGame() {
    this.isOver = true
    this.despawnAllPredators()
    this.physics.pause()
    sfx.victory()

    this.cameras.main.flash(420, 80, 210, 180)
    this.hud.banner('胜利！大白鲨已被吞噬')

    const result = await save.submitScore(this.score)
    if (result.isNewRecord) sfx.record()

    this.time.delayedCall(900, () => {
      this.scene.launch(SCENE_KEYS.RESULT, {
        score: this.score,
        eaten: this.eaten,
        level: this.level,
        seconds: Math.floor(this.elapsed / 1000),
        highScore: result.highScore,
        isNewRecord: result.isNewRecord,
        victory: true
      })
      this.scene.pause()
    })
  }

  updateDifficulty(delta) {
    this.elapsed += delta
    const nextLevel = Math.min(
      RAMP.maxLevel,
      1 + Math.floor(this.elapsed / RAMP.levelDurationMs)
    )
    if (nextLevel !== this.level) {
      this.level = nextLevel
      this.hud.setLevel(this.level)
      this.hud.banner(`难度提升 Lv.${this.level}`)
      sfx.levelUp()
    }
  }

  updatePredators(delta) {
    let movementScale = 1

    this.predatorGroup.children.each((predator) => {
      if (!predator.active) return
      const previousMode = predator.mode
      predator.updateThreat(this.player, delta, this.elapsed)

      if (predator.threatKind === 'barracuda'
        && previousMode === 'telegraph'
        && predator.mode === 'dash') {
        sfx.bossDash()
        this.cameras.main.shake(130, 0.004)
        this.hud?.banner('梭鱼锁定水道，开始冲刺')
      }

      if (predator.shouldRecycle(this.elapsed)) {
        predator.recycle()
        return
      }

      if (!this.player.isInvincible) {
        movementScale = Math.min(movementScale, predator.getSlowScale(this.player))
      }
    })

    this.player.setMovementScale(movementScale)
  }

  update(_time, delta) {
    if (this.isOver) return

    this.bubbles.update(delta)
    this.updateDifficulty(delta)
    this.maybeSpawnBoss()
    this.maybeSpawnPredator()
    this.updatePredators(delta)
    this.player.handleInput()

    // 生成节奏随等级加快，并受难度倍率影响
    const interval = Math.max(
      RAMP.minSpawnMs,
      (RAMP.baseSpawnMs - (this.level - 1) * RAMP.spawnStepMs) * this.diff.spawnScale
    )
    this.spawnAcc += delta
    if (this.spawnAcc >= interval) {
      this.spawnAcc = 0
      this.spawnFish()
    }

    this.fishGroup.children.each((fish) => {
      if (!fish.active) return
      fish.swim(delta)
      if (fish.isOffscreen()) fish.recycle()
    })

    if (this.boss && this.boss.active) {
      this.boss.swim(delta, this.updateBossDash())
      if ((this.bossVisibleUntil > 0 && this.elapsed >= this.bossVisibleUntil) || this.boss.isOffscreen()) {
        this.despawnBoss()
      }
    }

    this.hud.update(delta)
  }
}
