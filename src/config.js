export const GAME_W = 1280
export const GAME_H = 720

// 全局统一调色板：所有程序化素材都只从这里取色，保证美术风格一致
export const PALETTE = {
  deepTop: 0x0a4a72,
  deepBottom: 0x03101c,
  sand: 0xd8c08a,
  sandDark: 0xb2965f,
  weed: 0x1f7a5a,
  weedLight: 0x35b083,
  rock: 0x2b4256,
  bubble: 0xa9e8ff,
  ink: 0x062033,
  eye: 0x0b1d2b,
  white: 0xffffff,
  ui: 0x7fd4ff,
  danger: 0xff6b6b,
  good: 0x8ce99a
}

// 普通鱼按体型档位参与成长判定；同一档位的物种用游动方式制造不同走位压力。
export const SPECIES = [
  { key: 'fry',   label: '鱼苗',   tier: 0, radius: 13, combatSize: 42,  color: 0xffd166, accent: 0xf39c12, score: 1,   speed: [28, 58] },
  { key: 'guppy', label: '孔雀鱼', tier: 1, radius: 20, combatSize: 58,  color: 0x9be15d, accent: 0x52a447, score: 3,   speed: [34, 68] },
  { key: 'perch', label: '鲈鱼', tier: 2, radius: 29, combatSize: 127, color: 0x5ec2f0, accent: 0x1e7fb8, score: 8, speed: [55, 92], swimStyle: 'wander' },
  { key: 'grouper', label: '石斑鱼', tier: 2, radius: 34, combatSize: 158, color: 0xd59755, accent: 0x74412d, score: 10, speed: [42, 68], swimStyle: 'blocker' },
  { key: 'mackerel', label: '马鲛鱼', tier: 2, radius: 28, combatSize: 147, color: 0x83c8d8, accent: 0x376f8a, score: 10, speed: [95, 130], swimStyle: 'straight' },
  { key: 'tuna', label: '金枪鱼', tier: 3, radius: 42, combatSize: 158, color: 0xb388ff, accent: 0x6f45d8, score: 20, speed: [60, 102], swimStyle: 'wander' },
  { key: 'mahi', label: '鬼头刀', tier: 3, radius: 44, combatSize: 201, color: 0x56d6c9, accent: 0xf0c64f, score: 24, speed: [72, 108], swimStyle: 'straight' },
  { key: 'shark', label: '鲨鱼', tier: 4, radius: 70, combatSize: 253, color: 0xef6a6a, accent: 0xb33939, score: 50, speed: [66, 112] },
  { key: 'leviathan', label: '深海巨兽', tier: 5, radius: 112, combatSize: 326, color: 0xff7f50, accent: 0x9e2a2b, score: 125, speed: [36, 62] }
]

export const PLAYER_STAGES = [
  { minScore: 0, radius: 22, combatSize: 72 },
  { minScore: 90, radius: 34, combatSize: 125 },
  { minScore: 280, radius: 50, combatSize: 168 },
  { minScore: 700, radius: 78, combatSize: 259 },
  { minScore: 1500, radius: 120, combatSize: 328 },
  { minScore: 3200, radius: 190, combatSize: 624, canEatBoss: true }
]

export const GREAT_WHITE = {
  key: 'great-white',
  label: '大白鲨',
  tier: 6,
  // The shark is intentionally oversized: its visible body fills nearly half
  // of the playfield, while the final player form grows to the same scale.
  radius: 190,
  combatSize: 621,
  color: 0xdbe9f3,
  accent: 0x243b57,
  score: 600,
  speed: [155, 195],
  dashDelay: [1800, 2800],
  dashDurationMs: 780,
  dashMultiplier: 1.85,
  isBoss: true
}

// Special predators use a separate encounter director instead of the ordinary
// species pool. Their silhouettes and movement patterns communicate the threat
// before contact, while stage gates keep each encounter deterministic.
export const PREDATORS = {
  barracuda: {
    key: 'barracuda',
    label: '梭鱼猎手',
    tier: 5,
    radius: 96,
    combatSize: 342,
    combatHeight: 88,
    displayWidth: 380,
    color: 0x70d6d1,
    accent: 0xff7b54,
    score: 120,
    speed: [385, 385],
    warningMs: 700,
    lockMs: 150,
    dashDurationMs: [1600, 1900],
    fatigueSpeed: [145, 165],
    fatigueDurationMs: 1500,
    visibleMs: 5000,
    edibleFromStage: 4,
    maxActive: 2
  },
  hammerhead: {
    key: 'hammerhead',
    label: '锤头鲨',
    tier: 6,
    radius: 118,
    combatSize: 390,
    combatHeight: 150,
    displayWidth: 440,
    color: 0x8095a8,
    accent: 0x65c6d4,
    score: 180,
    speed: [145, 145],
    trackingSpeed: 135,
    visibleMs: 11500,
    edibleFromStage: 5,
    maxActive: 1
  },
  anglerfish: {
    key: 'anglerfish',
    label: '巨型鮟鱇鱼',
    tier: 5,
    radius: 110,
    combatSize: 310,
    combatHeight: 178,
    displayWidth: 360,
    color: 0x5f4b8b,
    accent: 0x54e1e8,
    score: 140,
    speed: [50, 70],
    slowRadius: 280,
    slowCoreRadius: 200,
    slowScale: 0.62,
    visibleMs: 30000,
    exitSpeed: 210,
    edibleFromStage: 4,
    maxActive: 2
  }
}

export const PREDATOR_SCHEDULE = {
  2: { firstDelay: [8000, 11000], cooldown: [15000, 19000], maxActive: 1, kinds: ['barracuda', 'anglerfish'] },
  3: { firstDelay: [6000, 8000], cooldown: [11000, 15000], maxActive: 1, kinds: ['barracuda', 'hammerhead', 'anglerfish'] },
  4: { firstDelay: [4000, 6000], cooldown: [8000, 11000], maxActive: 2, kinds: ['barracuda', 'hammerhead', 'anglerfish'] },
  5: { firstDelay: [3000, 4500], cooldown: [6500, 9000], maxActive: 3, kinds: ['barracuda', 'hammerhead', 'anglerfish'] }
}

export const PLAYER = {
  key: 'player',
  baseRadius: PLAYER_STAGES[0].radius,
  maxRadius: PLAYER_STAGES[PLAYER_STAGES.length - 1].radius,
  color: 0xffa94d,
  accent: 0xe8590c,
  accel: 950,
  maxSpeed: 340,
  minSpeed: 245,
  drag: 620,
  lives: 3,
  invincibleMs: 1600
}

// 可见鱼身相近时允许玩家吞食；明显大 12% 才会造成伤害，中间保留中性带。
export const EAT_MARGIN = 1.02
export const DANGER_MARGIN = 1.12

// 大白鲨从第四形态开始作为短时事件出现，越接近最终形态越频繁。
export const BOSS_SCHEDULE = {
  3: { firstDelay: [4500, 7000], cooldown: [32000, 44000], visibleMs: 11000, speedScale: 1.0 },
  4: { firstDelay: [3000, 5000], cooldown: [17000, 25000], visibleMs: 14000, speedScale: 1.08 },
  5: { firstDelay: [2000, 3500], cooldown: [9000, 14000], visibleMs: 18000, speedScale: 1.16 }
}

export const DIFFICULTY = {
  easy: {
    key: 'easy', label: '轻松', spawnScale: 1.12, speedScale: 0.85, bigFishScale: 0.82,
    lives: 4, initialThreats: [0, 0], earlyThreatRate: 0.14, earlyThreatCap: 1
  },
  normal: {
    key: 'normal', label: '普通', spawnScale: 0.88, speedScale: 1.0, bigFishScale: 1.35,
    lives: 3, initialThreats: [1, 1], earlyThreatRate: 0.265, earlyThreatCap: 2
  },
  hard: {
    key: 'hard', label: '困难', spawnScale: 0.68, speedScale: 1.2, bigFishScale: 1.85,
    lives: 2, initialThreats: [1, 2], earlyThreatRate: 0.34, earlyThreatCap: 3
  }
}

// 难度递增：每 24 秒升一级，给成长和走位留下更长的准备窗口。
export const RAMP = {
  levelDurationMs: 24000,
  maxLevel: 10,
  baseSpawnMs: 1050,
  minSpawnMs: 420,
  spawnStepMs: 48,
  speedPerLevel: 0.05,
  maxFish: 32
}

export const SCENE_KEYS = {
  BOOT: 'Boot',
  MENU: 'Menu',
  GAME: 'Game',
  PAUSE: 'Pause',
  RESULT: 'Result'
}
