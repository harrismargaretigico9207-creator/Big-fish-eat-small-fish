import Phaser from 'phaser'
import { GAME_W, GAME_H, PALETTE } from './config.js'
import { save } from './save.js'
import { getBgmState, setBgmTrack } from './audio.js'
import Boot from './scenes/Boot.js'
import Menu from './scenes/Menu.js'
import Game from './scenes/Game.js'
import Pause from './scenes/Pause.js'
import Result from './scenes/Result.js'

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: PALETTE.deepBottom,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W,
    height: GAME_H
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false
    }
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance'
  },
  // audio.js 统一管理本地音频与 WebAudio 后备，不使用 Phaser 音频管理器。
  audio: { noAudio: true },
  scene: [Boot, Menu, Game, Pause, Result]
}

const game = new Phaser.Game(config)

// 暴露给自动化冒烟测试用。只是 Phaser 实例引用，不涉及任何 Node 能力，
// 不影响 contextIsolation / sandbox 的隔离效果。
window.__game = game
window.__save = save
window.__smokeTest = location.hash === '#smoke'
if (window.__smokeTest) window.__audioTest = { getState: getBgmState, setTrack: setBgmTrack }
