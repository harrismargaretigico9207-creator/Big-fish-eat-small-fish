import { BGM_TRACKS } from './assets.js'

// 存档适配层：打包后走 preload 暴露的 saveAPI（主进程写 JSON）；
// 浏览器里 npm run dev 时降级到 localStorage，保证两种环境代码一致。
const FALLBACK_KEY = 'bigfish.save.v1'
const BGM_TRACK_IDS = new Set(BGM_TRACKS.map((track) => track.id))

const DEFAULTS = {
  version: 1,
  highScore: 0,
  settings: {
    volume: 0.6,
    muted: false,
    showFps: false,
    difficulty: 'normal',
    bgmTrack: BGM_TRACKS[0].id
  }
}

function hasBridge() {
  return typeof window !== 'undefined' && !!window.saveAPI
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function merge(raw) {
  const base = clone(DEFAULTS)
  if (!raw || typeof raw !== 'object') return base
  const settings = { ...base.settings, ...(raw.settings || {}) }
  if (!BGM_TRACK_IDS.has(settings.bgmTrack)) settings.bgmTrack = base.settings.bgmTrack
  return {
    version: DEFAULTS.version,
    highScore: Number.isFinite(raw.highScore) ? Math.max(0, Math.floor(raw.highScore)) : 0,
    settings
  }
}

function readFallback() {
  try {
    return merge(JSON.parse(localStorage.getItem(FALLBACK_KEY)))
  } catch {
    return clone(DEFAULTS)
  }
}

function writeFallback(data) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data))
  } catch {
    /* 隐私模式下写不进去也不该影响玩法 */
  }
}

export const save = {
  state: clone(DEFAULTS),
  mode: 'memory',

  async init() {
    if (hasBridge()) {
      this.mode = 'electron'
      try {
        this.state = merge(await window.saveAPI.load())
      } catch (err) {
        console.error('[save] load failed:', err)
        this.state = clone(DEFAULTS)
      }
    } else {
      this.mode = 'localStorage'
      this.state = readFallback()
    }
    return this.state
  },

  get settings() {
    return this.state.settings
  },

  get highScore() {
    return this.state.highScore
  },

  async patchSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch }
    if (hasBridge()) {
      try {
        const res = await window.saveAPI.save(this.state)
        if (res && res.data) this.state = merge(res.data)
      } catch (err) {
        console.error('[save] write failed:', err)
      }
    } else {
      writeFallback(this.state)
    }
    return this.state.settings
  },

  async submitScore(score) {
    const value = Math.max(0, Math.floor(score || 0))
    if (hasBridge()) {
      try {
        const res = await window.saveAPI.submitScore(value)
        if (res) {
          this.state.highScore = res.highScore
          return { isNewRecord: !!res.isNewRecord, highScore: res.highScore }
        }
      } catch (err) {
        console.error('[save] submitScore failed:', err)
      }
      return { isNewRecord: false, highScore: this.state.highScore }
    }
    const isNewRecord = value > this.state.highScore
    if (isNewRecord) {
      this.state.highScore = value
      writeFallback(this.state)
    }
    return { isNewRecord, highScore: this.state.highScore }
  },

  async reset() {
    if (hasBridge()) {
      try {
        const res = await window.saveAPI.reset()
        this.state = merge(res && res.data)
      } catch (err) {
        console.error('[save] reset failed:', err)
      }
    } else {
      this.state = clone(DEFAULTS)
      writeFallback(this.state)
    }
    return this.state
  },

  async info() {
    if (hasBridge()) {
      try {
        return await window.saveAPI.getInfo()
      } catch {
        return null
      }
    }
    return { version: 'dev', portable: false, savePath: 'localStorage', electron: '-', chrome: '-' }
  }
}
