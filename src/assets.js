export const ASSET_ROOT = './assets/fish-game'

export const ASSET_KEYS = {
  backgrounds: {
    game: 'game-bg',
    menu: 'menu-bg',
    keyArt: 'key-art'
  },
  player: 'player-stage-01',
  playerStages: [
    'player-stage-01',
    'player-stage-02',
    'player-stage-03',
    'player-stage-04',
    'player-stage-05',
    'player-stage-06'
  ],
  boss: 'great-white-shark',
  effects: {
    eat: 'eat-effect',
    growth: 'growth-effect',
    scoreBurst: 'score-burst',
    invincible: 'invincible-ring',
    bubblePop: 'bubble-pop',
    bubbleTrail: 'bubble-trail',
    hit: 'hit-effect',
    hitStrong: 'hit-effect-strong',
    danger: 'danger-flash',
    splash: 'water-splash',
    swirl: 'water-swirl'
  }
}

// These files are optional art overrides. The procedural silhouettes remain
// available when a generated PNG has not been copied into the project yet.
export const OPTIONAL_ASSET_KEYS = [
  'predator-barracuda',
  'predator-hammerhead',
  'predator-anglerfish'
]

// Alpha bounds of the processed sprites. Runtime sizing and collision both use
// these visible pixels, so transparent padding cannot distort perceived size.
export const IMAGE_BOUNDS = {
  'player-stage-01': { x: 63, y: 63, width: 788, height: 551 },
  'player-stage-02': { x: 44, y: 44, width: 553, height: 393 },
  'player-stage-03': { x: 63, y: 63, width: 788, height: 522 },
  'player-stage-04': { x: 69, y: 69, width: 866, height: 536 },
  'player-stage-05': { x: 72, y: 72, width: 906, height: 540 },
  'player-stage-06': { x: 80, y: 80, width: 1040, height: 604 },
  'great-white-shark': { x: 76, y: 76, width: 951, height: 482 },
  'small-fish-01': { x: 234, y: 116, width: 720, height: 373 },
  'small-fish-02': { x: 181, y: 64, width: 773, height: 431 },
  'small-fish-03': { x: 240, y: 86, width: 714, height: 403 },
  'small-fish-04': { x: 305, y: 119, width: 649, height: 370 },
  'medium-fish-01': { x: 90, y: 39, width: 864, height: 482 },
  'medium-fish-02': { x: 144, y: 49, width: 809, height: 461 },
  'medium-fish-03': { x: 144, y: 49, width: 809, height: 461 },
  'medium-fish-04': { x: 144, y: 49, width: 810, height: 461 },
  'grouper': { x: 13, y: 268, width: 1231, height: 658 },
  'spanish-mackerel': { x: 11, y: 331, width: 1232, height: 509 },
  'mahi-mahi': { x: 13, y: 287, width: 1228, height: 611 },
  'large-fish-01': { x: 61, y: 31, width: 926, height: 493 },
  'large-fish-02': { x: 61, y: 31, width: 926, height: 494 }
}

export const FISH_VISUALS = {
  fry: { keys: ['small-fish-01', 'small-fish-02'], baseFacing: 'right', displayWidth: 55 },
  guppy: { keys: ['small-fish-03', 'small-fish-04'], baseFacing: 'right', displayWidth: 82 },
  perch: { keys: ['medium-fish-01'], baseFacing: 'right', displayWidth: 150 },
  grouper: { keys: ['grouper'], baseFacing: 'right', displayWidth: 164 },
  mackerel: { keys: ['spanish-mackerel'], baseFacing: 'right', displayWidth: 150 },
  tuna: { keys: ['medium-fish-03'], baseFacing: 'right', displayWidth: 200 },
  mahi: { keys: ['mahi-mahi'], baseFacing: 'right', displayWidth: 206 },
  shark: { keys: ['large-fish-01'], baseFacing: 'left', displayWidth: 280 },
  leviathan: { keys: ['large-fish-02'], baseFacing: 'left', displayWidth: 360 },
  // Visible shark body is about 621px, nearly half of the 1280px game width.
  'great-white': { keys: [ASSET_KEYS.boss], baseFacing: 'right', displayWidth: 720 },
  barracuda: { keys: ['predator-barracuda', 'fish-barracuda'], baseFacing: 'right', displayWidth: 380 },
  hammerhead: { keys: ['predator-hammerhead', 'fish-hammerhead'], baseFacing: 'right', displayWidth: 440 },
  anglerfish: { keys: ['predator-anglerfish', 'fish-anglerfish'], baseFacing: 'right', displayWidth: 360 }
}

export const PLAYER_VISUALS = [
  { key: 'player-stage-01', baseFacing: 'right', displayWidth: 84 },
  { key: 'player-stage-02', baseFacing: 'right', displayWidth: 145 },
  { key: 'player-stage-03', baseFacing: 'right', displayWidth: 195 },
  { key: 'player-stage-04', baseFacing: 'left', displayWidth: 300 },
  { key: 'player-stage-05', baseFacing: 'left', displayWidth: 380 },
  { key: 'player-stage-06', baseFacing: 'right', displayWidth: 720 }
].map((visual) => ({ ...visual, visibleBounds: IMAGE_BOUNDS[visual.key] }))

export const BGM_TRACKS = [
  { id: 'aquarium', label: '水族馆漫游', path: 'audio/bgm/aquarium.mp3' },
  { id: 'aquatic-city', label: '沉没之城', path: 'audio/bgm/aquatic-city-vanished.mp3' },
  { id: 'deep-tones', label: '深海回声', path: 'audio/bgm/deep-tones.mp3' },
  { id: 'the-abyss', label: '无光深渊', path: 'audio/bgm/the-abyss.mp3' }
]

export const AUDIO_ASSETS = {
  bgm: BGM_TRACKS[0].path,
  click: 'audio/kenney/ui/click1.ogg',
  eatSmall: 'audio/creature/eat_01.ogg',
  eatLarge: 'audio/creature/eat_02.ogg',
  grow: 'audio/kenney/digital/powerUp1.ogg',
  hurt: 'audio/creature/hurt_01.ogg',
  levelUp: 'audio/kenney/digital/highUp.ogg',
  gameOver: 'audio/kenney/digital/lowDown.ogg',
  victory: 'audio/kenney/jingles/jingles_PIZZA/jingles_PIZZA15.ogg',
  record: 'audio/kenney/digital/powerUp1.ogg',
  bossDash: 'audio/water/splash_01.ogg'
}

export const UI_ICON_KEYS = {
  play: 'ui-play',
  pause: 'ui-pause',
  settings: 'ui-settings',
  restart: 'ui-restart',
  volume: 'ui-volume',
  mute: 'ui-mute',
  home: 'ui-home',
  exit: 'ui-exit',
  back: 'ui-back',
  trophy: 'ui-trophy'
}

export const DECORATION_KEYS = [
  'coral-bottom-left',
  'seaweed-cluster-a',
  'seaweed-cluster-b',
  'seaweed-cluster-c',
  'seaweed-cluster-d',
  'rock-coral-small',
  'rocks-and-shells',
  'branch-coral-row',
  'purple-sponge',
  'shell-collection',
  'sponge-collection',
  'starfish-collection'
]

const IMAGE_FILES = [
  [ASSET_KEYS.backgrounds.game, 'backgrounds/game-background-clean.png'],
  [ASSET_KEYS.backgrounds.menu, 'backgrounds/menu-background.png'],
  [ASSET_KEYS.backgrounds.keyArt, 'backgrounds/key-art.png'],
  ...PLAYER_VISUALS.map(({ key }) => [key, `sprites/${key}.png`]),
  [ASSET_KEYS.boss, 'sprites/great-white-shark.png'],
  ['predator-barracuda', 'sprites/barracuda.png'],
  ['predator-hammerhead', 'sprites/hammerhead.png'],
  ['predator-anglerfish', 'sprites/anglerfish.png'],
  ['small-fish-01', 'sprites/small-fish-01.png'],
  ['small-fish-02', 'sprites/small-fish-02.png'],
  ['small-fish-03', 'sprites/small-fish-03.png'],
  ['small-fish-04', 'sprites/small-fish-04.png'],
  ['medium-fish-01', 'sprites/medium-fish-01.png'],
  ['medium-fish-02', 'sprites/medium-fish-02.png'],
  ['medium-fish-03', 'sprites/medium-fish-03.png'],
  ['medium-fish-04', 'sprites/medium-fish-04.png'],
  ['grouper', 'sprites/grouper.png'],
  ['spanish-mackerel', 'sprites/spanish-mackerel.png'],
  ['mahi-mahi', 'sprites/mahi-mahi.png'],
  ['large-fish-01', 'sprites/large-fish-01.png'],
  ['large-fish-02', 'sprites/large-fish-02.png'],
  [ASSET_KEYS.effects.eat, 'effects/sparkle.png'],
  [ASSET_KEYS.effects.growth, 'effects/growth-ring.png'],
  [ASSET_KEYS.effects.scoreBurst, 'effects/score-burst.png'],
  [ASSET_KEYS.effects.invincible, 'effects/invincible-ring.png'],
  [ASSET_KEYS.effects.bubblePop, 'effects/bubble-pop.png'],
  [ASSET_KEYS.effects.bubbleTrail, 'effects/bubble-trail.png'],
  [ASSET_KEYS.effects.hit, 'effects/hit-flash-a.png'],
  [ASSET_KEYS.effects.hitStrong, 'effects/hit-flash-b.png'],
  [ASSET_KEYS.effects.danger, 'effects/danger-flash.png'],
  [ASSET_KEYS.effects.splash, 'effects/water-splash.png'],
  [ASSET_KEYS.effects.swirl, 'effects/water-swirl.png'],
  ...DECORATION_KEYS.map((key) => [key, `decorations/${key}.png`])
]

const SVG_FILES = [
  [UI_ICON_KEYS.play, 'ui-icons/no-padding/9-media/play.svg'],
  [UI_ICON_KEYS.pause, 'ui-icons/no-padding/9-media/pause.svg'],
  [UI_ICON_KEYS.settings, 'ui-icons/no-padding/8-ui/settings.svg'],
  [UI_ICON_KEYS.restart, 'ui-icons/no-padding/8-ui/refresh.svg'],
  [UI_ICON_KEYS.volume, 'ui-icons/no-padding/9-media/volume.svg'],
  [UI_ICON_KEYS.mute, 'ui-icons/no-padding/9-media/mute.svg'],
  [UI_ICON_KEYS.home, 'ui-icons/no-padding/6-buildings/house.svg'],
  [UI_ICON_KEYS.exit, 'ui-icons/no-padding/6-buildings/open-the-door.svg'],
  [UI_ICON_KEYS.back, 'ui-icons/no-padding/8-ui/arrow-left.svg'],
  [UI_ICON_KEYS.trophy, 'ui-icons/no-padding/1-game/trophy.svg']
]

export function preloadImageAssets(scene) {
  IMAGE_FILES.forEach(([key, relativePath]) => {
    scene.load.image(key, `${ASSET_ROOT}/${relativePath}`)
  })
  SVG_FILES.forEach(([key, relativePath]) => {
    scene.load.svg(key, `${ASSET_ROOT}/${relativePath}`, { width: 64, height: 64 })
  })
}

export function pickFishTexture(scene, speciesKey) {
  const visual = FISH_VISUALS[speciesKey]
  if (!visual) return { key: `fish-${speciesKey}`, baseFacing: 'right', displayWidth: null }

  const available = visual.keys.filter((key) => scene.textures.exists(key))
  if (available.length === 0) {
    return { key: `fish-${speciesKey}`, baseFacing: 'right', displayWidth: null }
  }

  const key = available[Math.floor(Math.random() * available.length)]
  return { ...visual, key, visibleBounds: IMAGE_BOUNDS[key] }
}

export function applyFacing(image, direction, baseFacing = 'right') {
  const pointsLeft = direction < 0
  image.setFlipX(baseFacing === 'right' ? pointsLeft : !pointsLeft)
  syncVisualBodyOffset(image)
}

/**
 * Fit the Arcade body to the visible torso, not to the transparent image canvas.
 * Phaser expects source-pixel dimensions here and applies the display scale.
 */
export function setVisualBody(image, visual, fallbackRadius = 0) {
  if (!image.body) return

  // setDisplaySize updates the Game Object immediately, while Arcade Physics
  // keeps its previous scale until the next step. Refresh it before setSize so
  // an evolution or pooled texture swap cannot leave a one-frame stale body.
  image.body.updateFromGameObject()

  const frameWidth = image.frame?.realWidth || image.width || 1
  const frameHeight = image.frame?.realHeight || image.height || 1
  const bounds = visual?.visibleBounds

  if (!bounds) {
    const bodyWidth = Math.max(2, fallbackRadius * 2 * 0.86 || frameWidth * 0.72)
    const bodyHeight = Math.max(2, fallbackRadius * 2 * 0.62 || frameHeight * 0.55)
    image.body.setSize(bodyWidth, bodyHeight, true)
    image._visualBody = null
    image.combatSize = fallbackRadius > 0 ? fallbackRadius * 2 : image.displayWidth
    image.combatHeight = fallbackRadius > 0 ? fallbackRadius * 1.4 : image.displayHeight
    return
  }

  const bodyWidth = Math.max(2, bounds.width * 0.72)
  const bodyHeight = Math.max(2, bounds.height * 0.55)
  const offsetX = bounds.x + (bounds.width - bodyWidth) / 2
  const offsetY = bounds.y + (bounds.height - bodyHeight) / 2

  image.body.setSize(bodyWidth, bodyHeight, false)
  image._visualBody = { frameWidth, offsetX, offsetY, bodyWidth }
  syncVisualBodyOffset(image)
  image.combatSize = (image.displayWidth || frameWidth) * (bounds.width / frameWidth)
  image.combatHeight = (image.displayHeight || frameHeight) * (bounds.height / frameHeight)
}

function syncVisualBodyOffset(image) {
  const visualBody = image._visualBody
  if (!visualBody || !image.body) return
  const offsetX = image.flipX
    ? visualBody.frameWidth - visualBody.offsetX - visualBody.bodyWidth
    : visualBody.offsetX
  image.body.setOffset(offsetX, visualBody.offsetY)
}

export function coverImage(image, width, height) {
  const scale = Math.max(width / image.width, height / image.height)
  return image.setScale(scale).setPosition(width / 2, height / 2).setOrigin(0.5)
}
