'use strict'
// 冒烟测试用例集：在真实 renderer 里逐项验证安全模型、场景流转与玩法。

module.exports = async function cases({ run, sleep, check, capture }) {
  // ---------- 安全模型（renderer 端实测）----------
  const sec = await run(`JSON.stringify({
    req: typeof window.require,
    proc: typeof window.process,
    mod: typeof window.module,
    buf: typeof window.Buffer,
    keys: Object.keys(window.saveAPI || {})
  })`)
  const s = JSON.parse(sec)
  check('S4r', 'renderer 内 window.require 不可用', s.req === 'undefined', s.req)
  check('S5r', 'renderer 内 window.process 不可用', s.proc === 'undefined', s.proc)
  check('S14', 'renderer 内 window.module 不可用', s.mod === 'undefined', s.mod)
  check('S15', 'renderer 内 Buffer 不可用', s.buf === 'undefined', s.buf)
  check('S6r', 'saveAPI 恰好暴露 5 个方法', s.keys.length === 5, s.keys.join(','))

  // ---------- 存档字段校验（S7）----------
  const inject = await run(`(async () => {
    const before = await window.saveAPI.load()
    // 故意塞非法值：负分、超范围音量、非法难度/曲目、注入额外字段
    await window.saveAPI.save({
      highScore: -999, __proto__evil: 1, extraField: 'x',
      settings: { volume: 42, muted: 'yes', difficulty: 'godmode', showFps: 1, bgmTrack: 'unknown-song' }
    })
    const after = await window.saveAPI.load()
    return JSON.stringify({ after })
  })()`)
  const a = JSON.parse(inject).after
  check('S7a', '负数最高分被 clamp 为 0', a.highScore === 0, String(a.highScore))
  check('S7b', '越界音量被 clamp 到 [0,1]', a.settings.volume >= 0 && a.settings.volume <= 1, String(a.settings.volume))
  check('S7c', '非法难度回退默认值', ['easy', 'normal', 'hard'].includes(a.settings.difficulty), a.settings.difficulty)
  check('S7d', '非布尔值被规整为布尔', typeof a.settings.muted === 'boolean', typeof a.settings.muted)
  check('S7e', '未知字段被丢弃', a.extraField === undefined && a.__proto__evil === undefined)
  check('S7g', '非法背景音乐回退默认曲目', a.settings.bgmTrack === 'aquarium', a.settings.bgmTrack)

  // 等 reset 真正落盘再继续，否则后续开局会读到被污染的难度设置
  const afterReset = JSON.parse(await run(`(async () => {
    await window.saveAPI.reset()
    const s = await window.saveAPI.load()
    // 同步刷新 renderer 侧缓存，Menu/Game 读的是它
    const mod = window.__save
    if (mod) { mod.state = s }
    return JSON.stringify(s)
  })()`))
  check('S7f', 'reset 后恢复默认难度', afterReset.settings.difficulty === 'normal', afterReset.settings.difficulty)
  check('S7h', 'reset 后恢复默认背景音乐', afterReset.settings.bgmTrack === 'aquarium', afterReset.settings.bgmTrack)

  // ---------- 场景注册与流转 ----------
  const bootErr = await run(`window.__bootError || ''`)
  check('B0', 'Boot 阶段无异常', !bootErr, String(bootErr).slice(0, 200))

  const bootStage = await run(`(() => {
    const b = window.__game.scene.getScene('Boot')
    return b && b.hint ? b.hint.text : '(no hint)'
  })()`)
  console.log(`        [诊断] Boot 停留在：${bootStage}`)

  const si = JSON.parse(await run(`JSON.stringify({
    all: window.__game.scene.scenes.map(s => s.scene.key),
    active: window.__game.scene.scenes.filter(s => s.scene.isActive()).map(s => s.scene.key)
  })`))
  check('F0', '五个场景全部注册', si.all.length === 5 && ['Boot','Menu','Game','Pause','Result'].every(k => si.all.includes(k)), si.all.join(','))
  check('F1', 'Boot 完成后自动进入 Menu', si.active.includes('Menu'), si.active.join(','))

  // ---------- 程序化纹理 ----------
  const missing = JSON.parse(await run(`(() => {
    const t = window.__game.textures
    const need = ['fish-fry','fish-guppy','fish-perch','fish-grouper','fish-mackerel',
                  'fish-tuna','fish-mahi','fish-shark','fish-leviathan',
                  'fish-player','fish-barracuda','fish-hammerhead','fish-anglerfish',
                  'bubble','heart','spark','bg-water','bg-seabed']
    return JSON.stringify(need.filter(k => !t.exists(k)))
  })()`))
  check('T1', '18 个程序化纹理全部生成', missing.length === 0, missing.join(','))

  const texSize = JSON.parse(await run(`(() => {
    const t = window.__game.textures.get('fish-shark').getSourceImage()
    const p = window.__game.textures.get('fish-player').getSourceImage()
    return JSON.stringify({ shark: [t.width, t.height], player: [p.width, p.height] })
  })()`))
  check('T2', '鱼类纹理尺寸正确', texSize.shark[0] > 0 && texSize.player[0] > 0,
    `shark ${texSize.shark.join('x')} / player ${texSize.player.join('x')}`)

  const imageAssets = JSON.parse(await run(`(() => {
    const t = window.__game.textures
    const need = ['game-bg','menu-bg','key-art',
      'player-stage-01','player-stage-02','player-stage-03',
      'player-stage-04','player-stage-05','player-stage-06','great-white-shark',
      'small-fish-01','small-fish-02','small-fish-03','small-fish-04',
      'medium-fish-01','medium-fish-02','medium-fish-03','medium-fish-04',
      'grouper','spanish-mackerel','mahi-mahi',
      'large-fish-01','large-fish-02','eat-effect','growth-effect','hit-effect']
    return JSON.stringify({
      missing: need.filter(k => !t.exists(k)),
      errors: window.__assetLoadErrors || [],
      menuBackground: window.__game.scene.getScene('Menu').background.water.texture.key
    })
  })()`))
  check('T3', '本地图片素材全部加载且无错误', imageAssets.missing.length === 0 && imageAssets.errors.length === 0,
    [...imageAssets.missing, ...imageAssets.errors].join(','))
  check('T4', '菜单使用本地图片背景', imageAssets.menuBackground === 'menu-bg', imageAssets.menuBackground)

  const bgmTracks = JSON.parse(await run(`(async () => {
    const ids = ['aquarium', 'aquatic-city', 'deep-tones', 'the-abyss']
    const states = []
    for (const id of ids) {
      window.__audioTest.setTrack(id)
      for (let i = 0; i < 30; i += 1) {
        const state = window.__audioTest.getState()
        if (state.readyState >= 1 || state.errorCode) break
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      states.push(window.__audioTest.getState())
    }
    window.__audioTest.setTrack('aquarium')
    return JSON.stringify(states)
  })()`))
  check('T4b', '四首本地背景音乐均可解码',
    bgmTracks.length === 4 && bgmTracks.every((state) => state.readyState >= 1 && state.errorCode === 0),
    bgmTracks.map((state) => `${state.trackId}:${state.readyState}/${state.errorCode}`).join(', '))
  await capture('menu-1280x720', { width: 1280, height: 720 })
  await capture('menu-800x450', { width: 800, height: 450 })
  await capture('menu-1280x720', { width: 1280, height: 720 })

  const buttonInput = JSON.parse(await run(`(() => {
    const menu = window.__game.scene.getScene('Menu')
    const settings = menu.mainGroup[1]
    const hit = settings.inputHit
    hit.emit('pointerdown', { button: 0 })
    const openedOnDown = menu.settingsOpen
    const hitAreaStable = settings.scaleX === 1 && settings.scaleY === 1
    hit.emit('pointerup', { button: 0 })
    const openedOnUp = menu.settingsOpen
    menu.toggleSettings(false)
    hit.emit('pointerdown', { button: 0 })
    hit.emit('pointerout')
    hit.emit('pointerup', { button: 0 })
    const openedAfterCancel = menu.settingsOpen
    return JSON.stringify({ hasZone: !!hit, openedOnDown, openedOnUp, openedAfterCancel, hitAreaStable })
  })()`))
  check('U1', '按钮使用独立 Zone 且在抬起时可靠确认',
    buttonInput.hasZone && !buttonInput.openedOnDown && buttonInput.openedOnUp)
  check('U2', '指针移出按钮后取消点击', !buttonInput.openedAfterCancel)
  check('U3', '按钮按下时命中区域保持稳定', buttonInput.hitAreaStable)

  await run(`window.__game.scene.getScene('Menu').toggleSettings(true)`)
  await capture('settings-1280x720', { width: 1280, height: 720 })
  await capture('settings-800x450', { width: 800, height: 450 })
  await capture('settings-1280x720', { width: 1280, height: 720 })
  const musicChoice = JSON.parse(await run(`(async () => {
    const menu = window.__game.scene.getScene('Menu')
    const plus = menu.musicStep.list[3]
    plus.inputHit.emit('pointerdown', { button: 0 })
    plus.inputHit.emit('pointerup', { button: 0 })
    await new Promise((resolve) => setTimeout(resolve, 120))
    const state = window.__audioTest.getState()
    const saved = window.__save.settings.bgmTrack
    await window.__save.patchSettings({ bgmTrack: 'aquarium' })
    window.__audioTest.setTrack('aquarium')
    menu.musicStep.refresh()
    menu.toggleSettings(false)
    return JSON.stringify({ saved, state, hasControl: !!menu.musicStep })
  })()`))
  check('U4', '设置页切歌会同步存档与实际播放源',
    musicChoice.hasControl && musicChoice.saved === 'aquatic-city' &&
      musicChoice.state.trackId === 'aquatic-city' && /aquatic-city-vanished\.mp3$/i.test(musicChoice.state.src),
    `${musicChoice.saved} / ${musicChoice.state.trackId}`)

  // ---------- 进入 Game ----------
  await run(`window.__game.scene.getScene('Menu').startGame()`)
  for (let i = 0; i < 40; i += 1) {
    if (await run(`window.__game.scene.isActive('Game')`)) break
    await sleep(100)
  }
  check('F2', 'Menu → Game 场景切换成功', await run(`window.__game.scene.isActive('Game')`) === true)

  // 读取初始状态时先冻结物理，避免随机鱼在测试断言前撞到玩家。
  await run(`(() => { window.__game.scene.getScene('Game').physics.pause(); return true })()`)

  const ist = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    return JSON.stringify({
      score: g.score, lives: g.lives, level: g.level,
      fish: g.fishGroup.countActive(true),
      bosses: g.bossGroup.getChildren().filter(f => f.active).length,
      bossObject: !!g.boss,
      bossBodyEnabled: !!g.boss?.body?.enable,
      pr: Math.round(g.player.radius),
      bounds: [g.physics.world.bounds.width, g.physics.world.bounds.height],
      playerTexture: g.player.texture.key,
      bossTexture: g.boss.texture.key,
      backgroundTexture: g.background.water.texture.key,
      fishTextures: g.fishGroup.getChildren().filter(f => f.active).map(f => f.texture.key),
      fishData: g.fishGroup.getChildren().filter(f => f.active).map(f => ({
        key: f.speciesKey,
        tier: f.speciesData.tier,
        distance: Math.round(Math.hypot(f.x - g.player.x, f.y - g.player.y))
      }))
    })
  })()`))
  check('G0', '初始分数 0 / 生命 3 / 等级 1', ist.score === 0 && ist.lives === 3 && ist.level === 1,
    `score=${ist.score} lives=${ist.lives} lv=${ist.level}`)
  check('G1', '开局预置鱼群已生成', ist.fish >= 6, `${ist.fish} 条`)
  const initialThreats = ist.fishData.filter((fish) => fish.tier >= 2)
  check('G1c', '普通难度开局有 1 条远离玩家的危险鱼',
    initialThreats.length === 1 && initialThreats[0].distance >= 400 &&
      ist.fishData.filter((fish) => fish.tier <= 1).length === 5,
    JSON.stringify(ist.fishData))
  check('G1b', '第四形态前大白鲨保持隐藏且只保留一个对象',
    ist.bosses === 0 && ist.bossObject && !ist.bossBodyEnabled,
    `${ist.bosses} 条 / body=${ist.bossBodyEnabled}`)
  check('G2', '世界边界避开沙地', ist.bounds[1] === 650, `${ist.bounds.join('x')}`)
  check('T5', 'Game 使用本地背景与鱼类图片',
    ist.playerTexture === 'player-stage-01' && ist.bossTexture === 'great-white-shark' &&
      ist.backgroundTexture === 'game-bg' &&
      ist.fishTextures.every(k => /^(?:(?:small|medium|large)-fish-|grouper$|spanish-mackerel$)/.test(k)),
    `${ist.backgroundTexture} / ${ist.playerTexture} / ${ist.bossTexture} / ${ist.fishTextures.join(',')}`)
  await sleep(380)
  await capture('game-1280x720')

  const earlyThreat = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    g.fishGroup.getChildren().forEach((fish) => {
      if (fish.active && fish.speciesData?.tier >= 2) fish.recycle()
    })
    const originalRandom = Math.random
    const spawned = []
    try {
      Math.random = () => 0.999999
      for (let i = 0; i < 3; i += 1) {
        const before = new Set(g.fishGroup.getChildren().filter((fish) => fish.active))
        g.spawnFish(false, true)
        spawned.push(g.fishGroup.getChildren().find((fish) => fish.active && !before.has(fish)))
      }
    } finally {
      Math.random = originalRandom
    }
    const out = { tiers: spawned.map((fish) => fish?.speciesData?.tier) }
    spawned.forEach((fish) => fish?.recycle())
    return JSON.stringify(out)
  })()`))
  check('G1d', '普通难度第一形态最多同时出现两条威胁鱼',
    earlyThreat.tiers[0] === 2 && earlyThreat.tiers[1] === 2 && earlyThreat.tiers[2] <= 1,
    earlyThreat.tiers.join(' → '))

  await run(`(() => { window.__game.scene.getScene('Game').physics.resume(); return true })()`)

  // ---------- 玩家移动 ----------
  const move = JSON.parse(await run(`(async () => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const x0 = p.x, y0 = p.y
    // 直接压住按键状态，模拟真实输入路径（不绕过 handleInput）
    p.keys.right.isDown = true; p.keys.down.isDown = true
    await new Promise(r => setTimeout(r, 700))
    const x1 = p.x, y1 = p.y
    p.keys.right.isDown = false; p.keys.down.isDown = false
    return JSON.stringify({ dx: Math.round(x1-x0), dy: Math.round(y1-y0), flip: p.flipX })
  })()`))
  check('G3', '键盘移动生效（右下）', move.dx > 20 && move.dy > 20, `dx=${move.dx} dy=${move.dy}`)

  const move2 = JSON.parse(await run(`(async () => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const x0 = p.x
    p.body.setVelocity(0, 0)
    p.keys.left.isDown = true
    await new Promise(r => setTimeout(r, 900))
    const x1 = p.x, f = p.flipX
    p.keys.left.isDown = false
    return JSON.stringify({ dx: Math.round(x1-x0), flip: f })
  })()`))
  check('G4', '向左移动且朝向翻转', move2.dx < -20 && move2.flip === true, `dx=${move2.dx} flip=${move2.flip}`)

  const keyboardOnly = await run(`(() => {
    const p = window.__game.scene.getScene('Game').player
    return JSON.stringify({ pointerTarget: 'pointerTarget' in p, setter: typeof p.setPointerTarget })
  })()`)
  const keyboardOnlyState = JSON.parse(keyboardOnly)
  check('G16', '玩家移动仅由键盘控制', !keyboardOnlyState.pointerTarget && keyboardOnlyState.setter === 'undefined',
    `pointerTarget=${keyboardOnlyState.pointerTarget} setter=${keyboardOnlyState.setter}`)

  const stageMap = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const scores = [0, 90, 280, 700, 1500, 3200]
    const stages = scores.map(score => {
      p.applyStage(0)
      p.growTo(score)
      return {
        stage: p.stageIndex,
        radius: p.radius,
        width: Math.round(p.displayWidth),
        combatSize: +p.combatSize.toFixed(2),
        expectedCombat: +(p.displayWidth * p.visualConfig.visibleBounds.width /
          p.texture.getSourceImage().width).toFixed(2),
        bodyWidth: +p.body.width.toFixed(2),
        texture: p.texture.key,
        canEatBoss: p.canEatBoss
      }
    })
    p.applyStage(0)
    return JSON.stringify(stages)
  })()`))
  check('G17', '六个分数阶段切换六张玩家鱼素材',
    stageMap.length === 6 && new Set(stageMap.map(s => s.texture)).size === 6 &&
      stageMap.every((s, i) => s.stage === i && s.texture === `player-stage-0${i + 1}`),
    stageMap.map(s => `${s.stage}:${s.texture}`).join(', '))
  check('G18', '玩家显示宽度与可见鱼身尺寸逐阶段同步增长',
    stageMap.every((s, i) =>
      Math.abs(s.combatSize - s.expectedCombat) < 0.2 &&
      s.bodyWidth > s.combatSize * 0.65 && s.bodyWidth < s.combatSize * 0.8 &&
      (i === 0 || (s.radius > stageMap[i - 1].radius &&
        s.width > stageMap[i - 1].width && s.combatSize > stageMap[i - 1].combatSize))),
    stageMap.map(s => `${s.radius}/${s.width}/${s.combatSize}/${s.expectedCombat}/${s.bodyWidth}`).join(' → '))
  check('G19', '只有最终形态可以吞噬大白鲨',
    stageMap.slice(0, -1).every(s => !s.canEatBoss) && stageMap.at(-1).canEatBoss)

  const legacyGate = JSON.parse(await run(`(() => {
    const p = window.__game.scene.getScene('Game').player
    p.applyStage(0); p.growTo(520)
    const out = { stage: p.stageIndex, canEatBoss: p.canEatBoss }
    p.applyStage(0)
    return JSON.stringify(out)
  })()`))
  check('G19b', '旧终局分数 520 不再直接进入最终形态',
    legacyGate.stage < 5 && !legacyGate.canEatBoss,
    `stage=${legacyGate.stage}`)

  const bossCadence = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.boss.recycle(); g.elapsed = 1000
    p.applyStage(2)
    g.updateBossScheduleForStage(2, true)
    g.bossNextSpawnAt = g.elapsed
    g.maybeSpawnBoss()
    const earlyActive = g.boss.active

    const sampleDelays = (stageIndex) => {
      const values = []
      for (let i = 0; i < 40; i += 1) {
        g.updateBossScheduleForStage(stageIndex, true)
        values.push(g.bossNextSpawnAt - g.elapsed)
      }
      return {
        min: Math.min(...values),
        max: Math.max(...values),
        avg: values.reduce((sum, value) => sum + value, 0) / values.length
      }
    }
    const stage4 = sampleDelays(3)
    const stage5 = sampleDelays(4)
    const finalStage = sampleDelays(5)

    p.applyStage(0); g.updateBossScheduleForStage(0, true); g.boss.recycle()
    return JSON.stringify({
      earlyActive, stage4, stage5, finalStage,
      bossObjects: g.bossGroup.getLength()
    })
  })()`))
  check('G19c', '大白鲨不会在第四形态前出现',
    !bossCadence.earlyActive && bossCadence.bossObjects === 1,
    JSON.stringify(bossCadence))
  check('G19d', '第四形态低频、第五形态和最终形态逐步增频',
    bossCadence.stage4.min >= 4500 && bossCadence.stage4.max <= 7000 &&
      bossCadence.stage5.min >= 3000 && bossCadence.stage5.max <= 5000 &&
      bossCadence.finalStage.min >= 2000 && bossCadence.finalStage.max <= 3500 &&
      bossCadence.stage4.avg > bossCadence.stage5.avg &&
      bossCadence.stage5.avg > bossCadence.finalStage.avg,
    `${Math.round(bossCadence.stage4.avg)}/${Math.round(bossCadence.stage5.avg)}/${Math.round(bossCadence.finalStage.avg)}ms`)

  const bossBehavior = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    p.applyStage(3)
    g.updateBossScheduleForStage(3, true)
    g.elapsed = 2000
    g.boss.recycle()
    g.spawnBoss(20000)

    const direction = g.boss.dirX
    g.boss.turnTimer = 0
    g.boss.swim(100)
    const noTurn = g.boss.dirX === direction
    const baseSpeed = Math.abs(g.boss.body.velocity.x)

    g.elapsed = g.bossDashAt
    const dashScale = g.updateBossDash()
    g.boss.swim(16, dashScale)
    const dashSpeed = Math.abs(g.boss.body.velocity.x)
    const firstDashUntil = g.bossDashUntil
    g.elapsed = firstDashUntil + 1
    const afterDashScale = g.updateBossDash()
    g.elapsed += 5000
    const laterScale = g.updateBossDash()
    const oneDash = g.bossDashUntil === firstDashUntil && g.bossHasDashed

    let fish = g.fishGroup.getFirstDead(false)
    if (!fish) {
      fish = g.fishGroup.getChildren().find((candidate) => candidate.active)
      fish?.recycle()
    }
    const meal = { key:'fry', label:'测试鱼', tier:0, radius:13, combatSize:42, color:0xffd166, accent:0xf39c12, score:999, speed:[28,58] }
    fish.spawn(g.boss.x, g.boss.y, meal, 1)
    const scoreBefore = g.score, eatenBefore = g.eaten
    g.onBossEatFish(g.boss, fish)
    const mealResult = {
      recycled: !fish.active,
      scoreUnchanged: g.score === scoreBefore,
      eatenUnchanged: g.eaten === eatenBefore
    }

    const out = {
      noTurn, baseSpeed, dashSpeed, dashScale, afterDashScale, laterScale, oneDash,
      mealResult, bossObjects: g.bossGroup.getLength()
    }
    g.despawnBoss()
    p.applyStage(0)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify(out)
  })()`))
  check('G19e', '大白鲨全程不掉头且每次出场只短暂冲刺一次',
    bossBehavior.noTurn && bossBehavior.dashScale > 1.7 &&
      bossBehavior.dashSpeed > bossBehavior.baseSpeed * 1.7 &&
      bossBehavior.afterDashScale === 1 && bossBehavior.laterScale === 1 && bossBehavior.oneDash,
    JSON.stringify(bossBehavior))
  check('G19f', '大白鲨会吞掉沿途普通鱼且不增加玩家收益',
    bossBehavior.mealResult.recycled && bossBehavior.mealResult.scoreUnchanged &&
      bossBehavior.mealResult.eatenUnchanged && bossBehavior.bossObjects === 1,
    JSON.stringify(bossBehavior.mealResult))

  // 第四形态是大白鲨首次进入正常遭遇循环的阶段。固定双方位置，
  // 用真实运行时尺寸验证威胁感，而不只检查最终形态的体型对比。
  const stageFourEncounter = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.score = 700
    p.applyStage(3)
    g.hud.setScore(g.score)
    g.hud.setNextTierHint(p, g.score)
    g.updateBossScheduleForStage(3, true)
    g.elapsed = 2000
    g.boss.recycle()
    g.spawnBoss(20000)
    p.setPosition(330, 360)
    p.body.setVelocity(0, 0)
    g.boss.setPosition(930, 360)
    g.boss.body.setVelocity(0, 0)
    return JSON.stringify({
      stage: p.stageIndex,
      playerCombat: Math.round(p.combatSize),
      bossCombat: Math.round(g.boss.combatSize),
      bossActive: g.boss.active
    })
  })()`))
  check('G19g', '第四形态遭遇大白鲨时保持明确体型压制',
    stageFourEncounter.stage === 3 && stageFourEncounter.bossActive &&
      stageFourEncounter.bossCombat >= stageFourEncounter.playerCombat * 2.2,
    `${stageFourEncounter.playerCombat}px → ${stageFourEncounter.bossCombat}px`)
  await sleep(500)
  await capture('stage-4-and-boss-1280x720')
  await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    g.despawnBoss()
    g.player.applyStage(0)
    g.score = 0
    g.hud.setScore(0)
    g.hud.setNextTierHint(g.player, 0)
    g.updateBossScheduleForStage(0, true)
    return true
  })()`)

  const bossThreat = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const oldLives = g.lives
    p.applyStage(4)
    p.invincibleUntil = 0
    g.boss.spawn(p.x, p.y, g.boss.speciesData, 1)
    g.onTouch(p, g.boss)
    const out = {
      stage: p.stageIndex,
      bossActive: g.boss.active,
      hurt: g.lives === oldLives - 1
    }
    g.lives = oldLives
    g.hud.setLives(oldLives)
    p.invincibleUntil = 0
    p.setAlpha(1)
    p.applyStage(0)
    g.resetBossAtEdge()
    return JSON.stringify(out)
  })()`))
  check('G20', '最终形态前碰撞大白鲨会受伤且大白鲨不消失',
    bossThreat.stage === 4 && bossThreat.bossActive && bossThreat.hurt,
    `stage=${bossThreat.stage} active=${bossThreat.bossActive} hurt=${bossThreat.hurt}`)

  const growthSpeed = JSON.parse(await run(`(() => {
    const p = window.__game.scene.getScene('Game').player
    p.applyStage(0)
    const small = p.body.maxVelocity.x
    p.applyStage(5)
    const large = p.body.maxVelocity.x
    p.applyStage(0)
    return JSON.stringify({ small, large })
  })()`))
  check('G21', '体型成长会降低最高速度，后期仍需走位',
    growthSpeed.large < growthSpeed.small,
    `${Math.round(growthSpeed.small)} → ${Math.round(growthSpeed.large)}`)

  // ---------- 三种特殊捕食者 ----------
  const predatorPool = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    g.physics.pause()
    g.despawnBoss()
    g.despawnAllPredators()
    const predators = g.predatorGroup.getChildren()
    const counts = predators.reduce((result, predator) => {
      result[predator.threatKind] = (result[predator.threatKind] || 0) + 1
      return result
    }, {})
    return JSON.stringify({
      total: predators.length,
      active: predators.filter((predator) => predator.active).length,
      bodiesEnabled: predators.filter((predator) => predator.body?.enable).length,
      counts
    })
  })()`))
  check('G23', '特殊捕食者对象池预置 2 条梭鱼、1 条锤头鲨和 2 条鮟鱇鱼',
    predatorPool.total === 5 && predatorPool.active === 0 && predatorPool.bodiesEnabled === 0 &&
      predatorPool.counts.barracuda === 2 && predatorPool.counts.hammerhead === 1 &&
      predatorPool.counts.anglerfish === 2,
    JSON.stringify(predatorPool))

  const predatorGates = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const kinds = ['barracuda', 'hammerhead', 'anglerfish']
    g.despawnBoss()
    g.despawnAllPredators()

    const beforeStageTwo = []
    for (const stageIndex of [0, 1]) {
      p.applyStage(stageIndex)
      g.updatePredatorScheduleForStage(stageIndex, true)
      for (const kind of kinds) beforeStageTwo.push(g.spawnPredator(kind, 10000))
      g.despawnAllPredators()
    }

    p.applyStage(2)
    g.updatePredatorScheduleForStage(2, true)
    const barracuda = g.spawnPredator('barracuda', 10000)
    g.despawnAllPredators()
    const anglerfish = g.spawnPredator('anglerfish', 10000)
    g.despawnAllPredators()
    const hammerhead = g.spawnPredator('hammerhead', 10000)
    g.despawnAllPredators()

    p.applyStage(0)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify({ beforeStageTwo, barracuda, anglerfish, hammerhead })
  })()`))
  check('G24', '特殊捕食者从第三形态开始按种类解锁',
    predatorGates.beforeStageTwo.every((spawned) => spawned === false) &&
      predatorGates.barracuda && predatorGates.anglerfish && !predatorGates.hammerhead,
    JSON.stringify(predatorGates))

  const barracudaBehavior = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const oldElapsed = g.elapsed
    const oldLevel = g.level
    const oldPosition = { x: p.x, y: p.y }
    g.despawnBoss()
    g.despawnAllPredators()
    g.level = 1
    p.applyStage(2)
    p.setPosition(350, 170)
    g.updatePredatorScheduleForStage(2, true)
    const spawned = g.spawnPredator('barracuda', 10000)
    const barracuda = g.getActivePredators().find((predator) => predator.threatKind === 'barracuda')

    const startY = barracuda?.y
    p.setPosition(350, 420)
    barracuda?.updateThreat(p, 16, barracuda.lockAt - 20)
    const followY = barracuda?.y
    const lockedY = barracuda?.lockedY
    p.setPosition(350, 110)
    barracuda?.updateThreat(p, 16, barracuda.modeUntil - 1)
    const heldY = barracuda?.y
    barracuda?.updateThreat(p, 16, barracuda.modeUntil)
    const dashUntil = barracuda?.modeUntil
    barracuda?.updateThreat(p, 16, dashUntil)
    const out = {
      spawned,
      startY,
      followY,
      lockedY,
      heldY,
      mode: barracuda?.mode,
      visible: barracuda?.visible,
      dashSpeed: barracuda?.definition?.speed?.[0] || 0,
      fatigueMode: barracuda?.mode,
      fatigueSpeed: Math.abs(barracuda?.body?.velocity?.x || 0),
      fatigueDuration: (barracuda?.modeUntil || 0) - (dashUntil || 0)
    }

    g.despawnAllPredators()
    g.elapsed = oldElapsed
    g.level = oldLevel
    p.applyStage(0)
    p.setPosition(oldPosition.x, oldPosition.y)
    p.body.setVelocity(0, 0)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify(out)
  })()`))
  check('G25', '梭鱼预警线先追随玩家纵向位置再锁定水道',
    barracudaBehavior.spawned && barracudaBehavior.followY > barracudaBehavior.startY &&
      Math.abs(barracudaBehavior.followY - barracudaBehavior.lockedY) < 0.01 &&
      Math.abs(barracudaBehavior.heldY - barracudaBehavior.lockedY) < 0.01,
    JSON.stringify(barracudaBehavior))
  check('G25b', '梭鱼预警结束后进入可见高速冲刺',
    barracudaBehavior.visible && barracudaBehavior.dashSpeed === 385,
    JSON.stringify(barracudaBehavior))
  check('G25c', '梭鱼冲刺后进入 1.5 秒低速疲劳窗口',
    barracudaBehavior.fatigueMode === 'fatigue' &&
      barracudaBehavior.fatigueSpeed >= 145 && barracudaBehavior.fatigueSpeed <= 165 &&
      barracudaBehavior.fatigueDuration === 1500,
    JSON.stringify(barracudaBehavior))

  const hammerheadBehavior = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const oldLevel = g.level
    const oldPosition = { x: p.x, y: p.y }
    g.despawnBoss()
    g.despawnAllPredators()
    g.level = 1
    p.applyStage(3)
    g.updatePredatorScheduleForStage(3, true)
    const spawned = g.spawnPredator('hammerhead', 10000)
    const hammerhead = g.getActivePredators().find((predator) => predator.threatKind === 'hammerhead')

    hammerhead?.setPosition(900, 150)
    hammerhead?.body.setVelocity(hammerhead.dirX * 145, 0)
    p.setPosition(350, 500)
    hammerhead?.updateThreat(p, 500, g.elapsed)
    const downVy = hammerhead?.body?.velocity?.y || 0
    hammerhead?.setPosition(900, 180)
    hammerhead?.body.setVelocity(hammerhead.dirX * 145, 0)
    p.setPosition(350, 50)
    hammerhead?.updateThreat(p, 500, g.elapsed)
    const upVy = hammerhead?.body?.velocity?.y || 0
    const out = { spawned, downVy, upVy }

    g.despawnAllPredators()
    g.level = oldLevel
    p.applyStage(0)
    p.setPosition(oldPosition.x, oldPosition.y)
    p.body.setVelocity(0, 0)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify(out)
  })()`))
  check('G26', '锤头鲨持续沿纵向追踪玩家且速度有上限',
    hammerheadBehavior.spawned && hammerheadBehavior.downVy > 0 && hammerheadBehavior.upVy < 0 &&
      Math.abs(hammerheadBehavior.downVy) <= 170 && Math.abs(hammerheadBehavior.upVy) <= 170,
    JSON.stringify(hammerheadBehavior))

  const anglerfishBehavior = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const oldPosition = { x: p.x, y: p.y }
    const oldLevel = g.level
    const oldDiff = g.diff
    g.despawnBoss()
    g.despawnAllPredators()
    g.level = 1
    p.applyStage(2)
    g.updatePredatorScheduleForStage(2, true)
    const spawned = g.spawnPredator('anglerfish', 10000)
    const anglerfish = g.getActivePredators().find((predator) => predator.threatKind === 'anglerfish')
    anglerfish?.setPosition(620, 300)
    if (anglerfish) {
      anglerfish.hasEntered = true
      anglerfish.expireAt = g.elapsed + 10000
    }

    p.invincibleUntil = 0
    p.setPosition(500, 300)
    g.updatePredators(16)
    const insideScale = p.movementScale
    p.setPosition(860, 300)
    g.updatePredators(16)
    const outerScale = p.movementScale
    p.setPosition(920, 300)
    g.updatePredators(16)
    const outsideScale = p.movementScale
    p.setPosition(620, 300)
    p.invincibleUntil = g.time.now + 10000
    g.updatePredators(16)
    const invincibleScale = p.movementScale

    p.invincibleUntil = 0
    if (anglerfish) {
      anglerfish.expireAt = g.elapsed
      anglerfish.updateThreat(p, 16, g.elapsed)
    }
    const exitsInsteadOfVanishing = !!anglerfish && anglerfish.active &&
      anglerfish.mode === 'exit' && !anglerfish.shouldRecycle(g.elapsed)
    const exitSpeed = Math.abs(anglerfish?.body?.velocity?.x || 0)

    if (anglerfish) {
      anglerfish.mode = 'drift'
      anglerfish.expireAt = Number.POSITIVE_INFINITY
      anglerfish.setPosition(620, 150)
    }
    const paired = g.spawnPredator('anglerfish', 10000, {
      paired: true,
      ignoreScheduleCap: true,
      avoidY: anglerfish?.y
    })
    const anglers = g.getActivePredators().filter((predator) => predator.threatKind === 'anglerfish')
    const pairGap = anglers.length === 2 ? Math.abs(anglers[0].y - anglers[1].y) : 0
    anglers.forEach((predator) => predator.setPosition(620, 300))
    p.setPosition(620, 300)
    g.updatePredators(16)
    const stackedScale = p.movementScale

    g.diff = { ...oldDiff, key: 'normal' }
    const normalChances = [1, 4, 6, 8].map((level) => {
      g.level = level
      return g.doubleAnglerChance()
    })
    g.diff = { ...oldDiff, key: 'hard' }
    const hardChances = [1, 4, 6, 8].map((level) => {
      g.level = level
      return g.doubleAnglerChance()
    })
    const out = {
      spawned, insideScale, outerScale, outsideScale, invincibleScale,
      exitsInsteadOfVanishing, exitSpeed, paired, pairGap, stackedScale,
      normalChances, hardChances
    }

    p.invincibleUntil = 0
    p.setAlpha(1)
    g.despawnAllPredators()
    g.level = oldLevel
    g.diff = oldDiff
    p.applyStage(0)
    p.setPosition(oldPosition.x, oldPosition.y)
    p.body.setVelocity(0, 0)
    p.setMovementScale(1)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify(out)
  })()`))
  check('G27', '进入鮟鱇鱼光域后玩家移动倍率精确降至 0.62',
    anglerfishBehavior.spawned && anglerfishBehavior.insideScale === 0.62 &&
      anglerfishBehavior.outerScale > 0.79 && anglerfishBehavior.outerScale < 0.83,
    JSON.stringify(anglerfishBehavior))
  check('G27b', '离开光域或处于无敌状态时减速立即解除',
    anglerfishBehavior.outsideScale === 1 && anglerfishBehavior.invincibleScale === 1,
    JSON.stringify(anglerfishBehavior))
  check('G27c', '鮟鱇鱼到期后闪烁加速离场而非屏内硬消失',
    anglerfishBehavior.exitsInsteadOfVanishing && anglerfishBehavior.exitSpeed === 210,
    JSON.stringify(anglerfishBehavior))
  check('G27d', '双鮟鱇鱼保持垂直间距且减速不叠乘',
    anglerfishBehavior.paired && anglerfishBehavior.pairGap >= 200 &&
      anglerfishBehavior.stackedScale === 0.62,
    JSON.stringify(anglerfishBehavior))
  check('G27e', '双鮟鱇鱼概率按等级递增且困难额外增加 5%',
    anglerfishBehavior.normalChances.every((value, index) =>
      Math.abs(value - [0, 0.08, 0.16, 0.24][index]) < 0.0001) &&
      anglerfishBehavior.hardChances.every((value, index) =>
        Math.abs(value - [0, 0.13, 0.21, 0.29][index]) < 0.0001),
    JSON.stringify(anglerfishBehavior))

  const predatorCollision = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    const oldState = {
      score: g.score,
      eaten: g.eaten,
      lives: g.lives,
      stage: p.stageIndex,
      x: p.x,
      y: p.y
    }
    g.despawnBoss()
    g.despawnAllPredators()
    g.isOver = false
    g.score = 1500
    p.applyStage(4)
    p.setPosition(520, 330)
    g.hud.setScore(g.score)
    g.hud.setNextTierHint(p, g.score)
    g.updatePredatorScheduleForStage(4, true)

    const frontBarracudaSpawned = g.spawnPredator('barracuda', 10000)
    const frontBarracuda = g.getActivePredators().find((predator) => predator.threatKind === 'barracuda')
    if (frontBarracuda) {
      frontBarracuda.mode = 'fatigue'
      frontBarracuda.setVisible(true)
      frontBarracuda.clearEffect()
      frontBarracuda.setPosition(620, 330)
      p.setPosition(620 + frontBarracuda.dirX * 90, 330)
      p.facingDirection = frontBarracuda.dirX
      p.body.setVelocity(frontBarracuda.dirX * 120, 0)
    }
    const livesBeforeFront = g.lives
    if (frontBarracuda) g.onPredatorTouch(p, frontBarracuda)
    const barracudaFrontHurts = frontBarracudaSpawned && !frontBarracuda.active &&
      g.lives === livesBeforeFront - 1

    g.tweens.killTweensOf(p)
    p.invincibleUntil = 0
    p.setAlpha(1)
    const barracudaSpawned = g.spawnPredator('barracuda', 10000)
    const barracuda = g.getActivePredators().find((predator) => predator.threatKind === 'barracuda')
    if (barracuda) {
      barracuda.mode = 'fatigue'
      barracuda.setVisible(true)
      barracuda.clearEffect()
      barracuda.setPosition(620, 330)
      p.setPosition(620 - barracuda.dirX * 90, 330)
      p.facingDirection = barracuda.dirX
      p.body.setVelocity(barracuda.dirX * 120, 0)
    }
    const beforeBarracuda = g.score
    const barracudaScore = barracuda?.scoreValue || 0
    if (barracuda) g.onPredatorTouch(p, barracuda)
    const barracudaEaten = !!barracuda && barracudaScore > 0 && !barracuda.active &&
      g.score === beforeBarracuda + barracudaScore

    const anglerfishSpawned = g.spawnPredator('anglerfish', 10000)
    const anglerfish = g.getActivePredators().find((predator) => predator.threatKind === 'anglerfish')
    const beforeAnglerfish = g.score
    const anglerfishScore = anglerfish?.scoreValue || 0
    if (anglerfish) g.onPredatorTouch(p, anglerfish)
    const anglerfishEaten = !!anglerfish && anglerfishScore > 0 && !anglerfish.active &&
      g.score === beforeAnglerfish + anglerfishScore

    const hammerheadSpawned = g.spawnPredator('hammerhead', 10000)
    const hammerhead = g.getActivePredators().find((predator) => predator.threatKind === 'hammerhead')
    g.tweens.killTweensOf(p)
    p.invincibleUntil = 0
    p.setAlpha(1)
    const livesBeforeHammerhead = g.lives
    if (hammerhead) {
      hammerhead.contactCooldownUntil = 0
      g.onPredatorTouch(p, hammerhead)
    }
    const hammerheadHurts = !!hammerhead && hammerhead.active &&
      g.lives === livesBeforeHammerhead - 1

    g.tweens.killTweensOf(p)
    p.invincibleUntil = 0
    p.setAlpha(1)
    g.score = 3200
    p.applyStage(5)
    g.hud.setScore(g.score)
    g.hud.setNextTierHint(p, g.score)
    g.updatePredatorScheduleForStage(5, true)
    const finalBarracudaSpawned = g.spawnPredator('barracuda', 10000)
    const finalBarracuda = g.getActivePredators().find((predator) => predator.threatKind === 'barracuda')
    const beforeFinalBarracuda = g.score
    if (finalBarracuda) {
      finalBarracuda.mode = 'dash'
      finalBarracuda.setVisible(true)
      finalBarracuda.clearEffect()
      p.facingDirection = -finalBarracuda.dirX
      p.body.setVelocity(-finalBarracuda.dirX * 80, 0)
      g.onPredatorTouch(p, finalBarracuda)
    }
    const finalBarracudaEaten = finalBarracudaSpawned && !finalBarracuda.active &&
      g.score === beforeFinalBarracuda + finalBarracuda.scoreValue
    const beforeHammerhead = g.score
    if (hammerhead) {
      hammerhead.contactCooldownUntil = 0
      g.onPredatorTouch(p, hammerhead)
    }
    const hammerheadEaten = !!hammerhead && hammerhead.scoreValue > 0 && !hammerhead.active &&
      g.score === beforeHammerhead + hammerhead.scoreValue
    const out = {
      frontBarracudaSpawned,
      barracudaSpawned,
      finalBarracudaSpawned,
      anglerfishSpawned,
      hammerheadSpawned,
      barracudaFrontHurts,
      barracudaEaten,
      finalBarracudaEaten,
      anglerfishEaten,
      hammerheadHurts,
      hammerheadEaten
    }

    g.tweens.killTweensOf(p)
    g.despawnAllPredators()
    g.score = oldState.score
    g.eaten = oldState.eaten
    g.lives = oldState.lives
    p.invincibleUntil = 0
    p.setAlpha(1)
    p.applyStage(oldState.stage)
    p.setPosition(oldState.x, oldState.y)
    p.body.setVelocity(0, 0)
    p.setMovementScale(1)
    g.hud.setScore(g.score)
    g.hud.setLives(g.lives)
    g.hud.setNextTierHint(p, g.score)
    g.updatePredatorScheduleForStage(oldState.stage, true)
    g.updateBossScheduleForStage(oldState.stage, true)
    return JSON.stringify(out)
  })()`))
  check('G28', '第五形态可从疲劳梭鱼背后追击吞噬，并可吞噬鮟鱇鱼',
    predatorCollision.barracudaSpawned && predatorCollision.anglerfishSpawned &&
      predatorCollision.barracudaEaten && predatorCollision.anglerfishEaten,
    JSON.stringify(predatorCollision))
  check('G28a', '第五形态正面碰撞疲劳梭鱼仍会受伤',
    predatorCollision.frontBarracudaSpawned && predatorCollision.barracudaFrontHurts,
    JSON.stringify(predatorCollision))
  check('G28b', '第五形态碰撞锤头鲨会受伤且锤头鲨保留',
    predatorCollision.hammerheadSpawned && predatorCollision.hammerheadHurts,
    JSON.stringify(predatorCollision))
  check('G28c', '最终形态可吞噬锤头鲨',
    predatorCollision.hammerheadEaten,
    JSON.stringify(predatorCollision))
  check('G28d', '最终形态可从任意方向吞噬梭鱼',
    predatorCollision.finalBarracudaSpawned && predatorCollision.finalBarracudaEaten,
    JSON.stringify(predatorCollision))

  const threatExclusion = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.despawnBoss()
    g.despawnAllPredators()
    p.applyStage(3)
    g.updatePredatorScheduleForStage(3, true)
    g.updateBossScheduleForStage(3, true)

    const predatorSpawned = g.spawnPredator('anglerfish', 10000)
    g.bossNextSpawnAt = g.elapsed
    g.maybeSpawnBoss()
    const bossBlockedByPredator = !g.boss.active && g.bossNextSpawnAt === g.elapsed + 1500

    g.despawnAllPredators()
    g.bossNextSpawnAt = g.elapsed
    g.maybeSpawnBoss()
    const bossSpawned = g.boss.active
    const predatorBlockedByBoss = g.spawnPredator('barracuda', 10000) === false &&
      g.getActivePredators().length === 0
    const out = { predatorSpawned, bossBlockedByPredator, bossSpawned, predatorBlockedByBoss }

    g.despawnBoss()
    p.applyStage(0)
    p.body.setVelocity(0, 0)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    return JSON.stringify(out)
  })()`))
  check('G29', '大白鲨与特殊捕食者事件双向互斥',
    threatExclusion.predatorSpawned && threatExclusion.bossBlockedByPredator &&
      threatExclusion.bossSpawned && threatExclusion.predatorBlockedByBoss,
    JSON.stringify(threatExclusion))

  const predatorShot = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.physics.pause()
    g.despawnBoss()
    g.despawnAllPredators()
    g.score = 3200
    g.eaten = 0
    p.applyStage(5)
    p.setPosition(400, 500)
    p.body.setVelocity(0, 0)
    p.body.setAcceleration(0, 0)
    p.invincibleUntil = 0
    p.setAlpha(1)
    p.setVisible(true)
    p.setMovementScale(1)
    g.hud.setScore(g.score)
    g.hud.setNextTierHint(p, g.score)
    g.updatePredatorScheduleForStage(5, true)
    g.updateBossScheduleForStage(5, true)
    g.boss.recycle()
    g.bossNextSpawnAt = Number.POSITIVE_INFINITY

    const spawned = [
      g.spawnPredator('barracuda', 30000),
      g.spawnPredator('hammerhead', 30000),
      g.spawnPredator('anglerfish', 30000)
    ]
    const active = g.getActivePredators()
    const barracuda = active.find((predator) => predator.threatKind === 'barracuda')
    const hammerhead = active.find((predator) => predator.threatKind === 'hammerhead')
    const anglerfish = active.find((predator) => predator.threatKind === 'anglerfish')

    if (barracuda) {
      barracuda.mode = 'dash'
      barracuda.setVisible(true)
      barracuda.clearEffect()
      barracuda.setPosition(220, 160)
      barracuda.body.setVelocity(barracuda.dirX * 350, 0)
    }
    hammerhead?.setPosition(980, 500)
    hammerhead?.body.setVelocity(hammerhead.dirX * 145, 0)
    anglerfish?.setPosition(1080, 240)
    for (const predator of active) {
      predator.hasEntered = true
      predator.expireAt = Number.POSITIVE_INFINITY
    }
    anglerfish?.effectHandle?.update?.()
    g.predatorNextSpawnAt = Number.POSITIVE_INFINITY
    g.tweens.killTweensOf(g.hud.bannerText)
    g.hud.bannerText.setText('').setAlpha(0)

    return JSON.stringify({
      stage: p.stageIndex,
      spawned,
      bossActive: g.boss.active,
      kinds: active.map((predator) => predator.threatKind).sort(),
      barracudaMode: barracuda?.mode,
      barracudaVisible: barracuda?.visible,
      positions: active.map((predator) => ({
        kind: predator.threatKind,
        x: Math.round(predator.x),
        y: Math.round(predator.y)
      }))
    })
  })()`))
  check('G30', '三种特殊捕食者可同时形成最终阶段遭遇',
    predatorShot.stage === 5 && predatorShot.spawned.every(Boolean) && !predatorShot.bossActive &&
      predatorShot.kinds.join(',') === 'anglerfish,barracuda,hammerhead' &&
      predatorShot.barracudaMode === 'dash' && predatorShot.barracudaVisible,
    JSON.stringify(predatorShot))
  await sleep(350)
  await capture('three-predators-800x450', { width: 800, height: 450 })
  await capture('three-predators-1280x720', { width: 1280, height: 720 })
  await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.despawnAllPredators()
    g.boss.recycle()
    g.score = 0
    g.eaten = 0
    g.lives = 3
    g.isOver = false
    g.victory = false
    p.applyStage(0)
    p.setPosition(g.scale.width * 0.3, g.scale.height * 0.5)
    p.body.setVelocity(0, 0)
    p.body.setAcceleration(0, 0)
    p.invincibleUntil = 0
    p.setAlpha(1)
    p.setVisible(true)
    p.setAngle(0)
    p.setMovementScale(1)
    g.hud.setScore(0)
    g.hud.setLives(3)
    g.hud.setNextTierHint(p, 0)
    g.tweens.killTweensOf(g.hud.bannerText)
    g.hud.bannerText.setText('').setAlpha(0)
    g.updatePredatorScheduleForStage(0, true)
    g.updateBossScheduleForStage(0, true)
    g.physics.resume()
    return true
  })()`)

  // ---------- 吃鱼、加分、成长 ----------
  const eat = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.score = 0; g.lives = 3; g.isOver = false; g.victory = false
    p.applyStage(0); p.invincibleUntil = 0; p.setAlpha(1)
    const r0 = p.radius, s0 = g.score, t0 = p.texture.key
    // 用一条测试鱼跨过首个进化阈值，同时验证加分、回收和换形态。
    let fry = g.fishGroup.getFirstDead(false) || null
    if (!fry) {
      fry = g.fishGroup.getChildren().find((candidate) => candidate.active) || null
      if (fry) fry.recycle()
    }
    const sp = { key:'fry', label:'鱼苗', tier:0, radius:13, color:0xffd166, accent:0xf39c12, score:90, speed:[28,58] }
    let f = fry
    if (!f) { return JSON.stringify({ err: 'no pooled fish' }) }
    f.spawn(p.x, p.y, sp, 1)
    g.onTouch(p, f)
    return JSON.stringify({
      s0, s1: g.score, r0: +r0.toFixed(2), r1: +p.radius.toFixed(2),
      t0, t1: p.texture.key, stage: p.stageIndex, alive: f.active
    })
  })()`))
  check('G5', '吃小鱼加分', eat.s1 > eat.s0, `${eat.s0} → ${eat.s1}`)
  check('G6', '被吃的鱼回收进对象池', eat.alive === false)
  check('G7', '跨过分数阈值后体型和形态同步进化',
    eat.r1 > eat.r0 && eat.t1 !== eat.t0 && eat.stage === 1,
    `${eat.r0}/${eat.t0} → ${eat.r1}/${eat.t1}`)

  // ---------- 中性带：体型接近互不判定 ----------
  const neutral = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.score = 60; p.applyStage(1); p.invincibleUntil = 0; p.setAlpha(1)
    const s0 = g.score, l0 = g.lives
    const near = { key:'near-neutral', label:'中性鱼', tier:1, radius: p.combatSize / 2, combatSize: p.combatSize, color:0x9be15d, accent:0x52a447, score:3, speed:[34,68] }
    let f = g.fishGroup.getFirstDead(false)
    if (!f) {
      f = g.fishGroup.getChildren().find((candidate) => candidate.active) || null
      if (f) f.recycle()
    }
    if (!f) return JSON.stringify({ err:'pool empty' })
    f.spawn(p.x, p.y, near, 1)
    f.combatSize = p.combatSize * 1.07
    g.onTouch(p, f)
    const out = { dScore: g.score - s0, dLives: g.lives - l0 }
    f.recycle()
    return JSON.stringify(out)
  })()`))
  check('G8', '中性带内互不判定', neutral.dScore === 0 && neutral.dLives === 0,
    `Δscore=${neutral.dScore} Δlives=${neutral.dLives}`)

  // ---------- 撞大鱼掉命 + 无敌帧 ----------
  const hurt = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    p.invincibleUntil = 0
    const l0 = g.lives
    const big = { key:'shark', label:'鲨鱼', tier:4, radius: p.radius * 2.5, color:0xef6a6a, accent:0xb33939, score:50, speed:[52,98] }
    let f = g.fishGroup.getFirstDead(false)
    if (!f) {
      f = g.fishGroup.getChildren().find((candidate) => candidate.active) || null
      if (f) f.recycle()
    }
    if (!f) return JSON.stringify({ err:'pool empty' })
    f.spawn(p.x + 5, p.y, big, 1)
    g.onTouch(p, f)
    const l1 = g.lives
    const inv = p.isInvincible
    // 无敌帧内再撞一次，不应再掉命
    g.onTouch(p, f)
    const l2 = g.lives
    f.recycle()
    return JSON.stringify({ l0, l1, l2, inv })
  })()`))
  check('G9', '撞大鱼掉一条命', hurt.l1 === hurt.l0 - 1, `${hurt.l0} → ${hurt.l1}`)
  check('G10', '受伤后进入无敌状态', hurt.inv === true)
  check('G11', '无敌帧内不再掉命', hurt.l2 === hurt.l1, `${hurt.l1} → ${hurt.l2}`)

  // ---------- NPC 随机游动 ----------
  const swim = JSON.parse(await run(`(async () => {
    const g = window.__game.scene.getScene('Game')
    const arr = g.fishGroup.getChildren().filter(f => f.active).slice(0, 6)
    const p0 = arr.map(f => ({x:f.x, y:f.y, phase:f.wavePhase}))
    arr.forEach(f => f.swim(800))
    const moved = arr.filter((f,i) => Math.abs(f.body.velocity.x) > 3).length
    const wavy = arr.filter((f,i) => f.wavePhase !== p0[i].phase && Math.abs(f.body.velocity.y) > 0.5).length
    return JSON.stringify({ n: arr.length, moved, wavy })
  })()`))
  check('G12', 'NPC 鱼水平游动', swim.moved >= Math.max(1, swim.n - 1), `${swim.moved}/${swim.n}`)
  check('G13', 'NPC 鱼竖向摆动', swim.wavy >= 1, `${swim.wavy}/${swim.n}`)

  // ---------- 难度递增 ----------
  const ramp = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const l0 = g.level
    g.elapsed = 24000 * 3 + 100   // 直接推进计时，触发升级
    g.updateDifficulty(16)
    return JSON.stringify({ l0, l1: g.level })
  })()`))
  check('G14', '难度随时间递增', ramp.l1 > ramp.l0, `Lv.${ramp.l0} → Lv.${ramp.l1}`)

  const spawnMix = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.fishGroup.getChildren().forEach((fish) => fish.recycle())
    p.applyStage(3)
    g.level = 6
    const counts = [0, 0, 0, 0, 0, 0]
    const samples = 600
    for (let i = 0; i < samples; i += 1) {
      g.spawnFish()
      const fish = g.fishGroup.getChildren().find((candidate) => candidate.active)
      if (fish) {
        counts[fish.speciesData.tier] += 1
        fish.recycle()
      }
    }
    p.applyStage(0)
    g.level = 1
    return JSON.stringify({ counts, samples })
  })()`))
  const largeFishRate = spawnMix.counts.slice(3).reduce((sum, n) => sum + n, 0) / spawnMix.samples
  check('G14b', '中后期大鱼刷新占比达到增强后的目标', largeFishRate >= 0.34,
    `${Math.round(largeFishRate * 100)}% / ${spawnMix.counts.join(',')}`)

  // ---------- 对象池上限 ----------
  const pool = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    for (let i = 0; i < 200; i++) g.spawnFish()
    return JSON.stringify({ active: g.fishGroup.countActive(true), total: g.fishGroup.getLength() })
  })()`))
    check('G15', '鱼群数量受对象池上限约束', pool.active <= 32 && pool.total <= 32,
    `active=${pool.active} total=${pool.total}`)

  // ---------- 暂停 / 恢复 ----------
  await run(`window.__game.scene.getScene('Game').pauseGame()`)
  await sleep(700)
  const paused = JSON.parse(await run(`JSON.stringify({
    pause: window.__game.scene.isActive('Pause'),
    gamePaused: window.__game.scene.isPaused('Game'),
    score: window.__game.scene.getScene('Game').score
  })`))
  check('F3', 'ESC 暂停：Pause 激活且 Game 冻结', paused.pause && paused.gamePaused,
    `pause=${paused.pause} gameFrozen=${paused.gamePaused}`)
  const pauseMusic = JSON.parse(await run(`(() => {
    const pause = window.__game.scene.getScene('Pause')
    return JSON.stringify({ hasControl: !!pause.musicStep, visible: !!pause.musicStep?.visible })
  })()`))
  check('U5', '暂停页也可切换背景音乐', pauseMusic.hasControl && pauseMusic.visible,
    JSON.stringify(pauseMusic))
  await capture('pause-1280x720')

  await run(`window.__game.scene.getScene('Pause').resumeGame()`)
  await sleep(700)
  const resumed = JSON.parse(await run(`JSON.stringify({
    game: window.__game.scene.isActive('Game'),
    pause: window.__game.scene.isActive('Pause'),
    score: window.__game.scene.getScene('Game').score
  })`))
  check('F4', '恢复后回到 Game 且分数不丢', resumed.game && !resumed.pause && resumed.score >= paused.score,
    `score ${paused.score} → ${resumed.score}`)

  // ---------- 生命耗尽 → Result ----------
  const finalScore = await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    g.score = 137; g.eaten = 12
    g.lives = 1
    g.isOver = false; g.victory = false
    g.physics.resume()
    const p = g.player
    p.invincibleUntil = 0
    p.setAlpha(1)
    const big = { key:'shark', label:'鲨鱼', tier:4, radius: p.radius * 3, color:0xef6a6a, accent:0xb33939, score:50, speed:[52,98] }
    const f = g.fishGroup.getFirstDead(false) || g.fishGroup.getChildren()[0]
    f.spawn(p.x + 5, p.y, big, 1)
    g.onTouch(p, f)
    return g.score
  })()`)
  await sleep(2200)
  const over = JSON.parse(await run(`JSON.stringify({
    result: window.__game.scene.isActive('Result'),
    isOver: window.__game.scene.getScene('Game').isOver
  })`))
  check('F5', '生命耗尽进入 Result 结算', over.result === true && over.isOver === true,
    `result=${over.result}`)
  await capture('result-1280x720')

  // ---------- 最高分持久化 ----------
  const hs = JSON.parse(await run(`(async () => {
    const s = await window.saveAPI.load()
    return JSON.stringify({ high: s.highScore })
  })()`))
  check('P1', '最高分已写入本地存档', hs.high === finalScore, `存档=${hs.high} 本局=${finalScore}`)

  // ---------- Result → 再来一局 ----------
  await run(`window.__game.scene.getScene('Result').again()`)
  for (let i = 0; i < 40; i += 1) {
    if (await run(`window.__game.scene.isActive('Game')`)) break
    await sleep(50)
  }
  await run(`(() => { window.__game.scene.getScene('Game').physics.pause(); return true })()`)
  const again = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    return JSON.stringify({ active: window.__game.scene.isActive('Game'), score: g.score, lives: g.lives, over: g.isOver })
  })()`))
  check('F6', 'Result → 再来一局重置状态', again.active && again.score === 0 && again.lives === 3 && !again.over,
    `score=${again.score} lives=${again.lives}`)

  // ---------- 最终形态吞噬唯一大白鲨 → 胜利 ----------
  const victoryReady = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.score = 3200
    g.eaten = 20
    p.growTo(g.score)
    g.hud.setScore(g.score)
    g.hud.setNextTierHint(p, g.score)
    p.setPosition(330, 360)
    g.boss.spawn(940, 360, g.boss.speciesData, 1)
    g.boss.body.setVelocity(0, 0)
    return JSON.stringify({
      stage: p.stageIndex,
      playerWidth: Math.round(p.displayWidth),
      bossWidth: Math.round(g.boss.displayWidth),
      playerCombat: Math.round(p.combatSize),
      bossCombat: Math.round(g.boss.combatSize),
      canEatBoss: p.canEatBoss
    })
  })()`))
  check('G22', '最终形态与大白鲨的可见鱼身尺寸对等',
    victoryReady.stage === 5 && victoryReady.canEatBoss &&
      victoryReady.playerWidth >= 700 && victoryReady.bossWidth >= 700 &&
      victoryReady.playerCombat >= 600 && victoryReady.bossCombat >= 600 &&
      Math.abs(victoryReady.playerCombat - victoryReady.bossCombat) <= 8,
    `${victoryReady.playerCombat}px ≈ ${victoryReady.bossCombat}px`)
  await sleep(500)
  await capture('final-player-and-boss-1280x720')

  const victoryScore = await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const p = g.player
    g.boss.setPosition(p.x, p.y)
    g.onTouch(p, g.boss)
    return g.score
  })()`)
  await sleep(2400)
  const won = JSON.parse(await run(`(() => {
    const g = window.__game.scene.getScene('Game')
    const r = window.__game.scene.getScene('Result')
    return JSON.stringify({
      result: window.__game.scene.isActive('Result'),
      victory: r.victory,
      isOver: g.isOver,
      bossActive: g.boss.active,
      finalStage: g.player.stageIndex,
      canEatBoss: g.player.canEatBoss
    })
  })()`))
  check('F8', '最终形态吞噬大白鲨后进入胜利结算',
    won.result && won.victory && won.isOver && !won.bossActive && won.finalStage === 5 && won.canEatBoss,
    JSON.stringify(won))
  await capture('victory-result-1280x720')

  const victoryHigh = JSON.parse(await run(`(async () => {
    const s = await window.saveAPI.load()
    return JSON.stringify({ high: s.highScore })
  })()`))
  check('P2', '胜利分数已写入最高分存档', victoryHigh.high === victoryScore,
    `存档=${victoryHigh.high} 胜利分数=${victoryScore}`)

  await run(`window.__game.scene.getScene('Result').again()`)
  for (let i = 0; i < 40; i += 1) {
    if (await run(`window.__game.scene.isActive('Game')`)) break
    await sleep(50)
  }

  // ---------- 返回主菜单 ----------
  await run(`window.__game.scene.getScene('Game').pauseGame()`)
  await sleep(600)
  await run(`window.__game.scene.getScene('Pause').toMenu()`)
  await sleep(1200)
  check('F7', 'Pause → 返回主菜单', await run(`window.__game.scene.isActive('Menu')`) === true)

  return { check, run, sleep }
}
