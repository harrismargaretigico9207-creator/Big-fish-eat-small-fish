import { save } from './save.js'
import { ASSET_ROOT, AUDIO_ASSETS, BGM_TRACKS } from './assets.js'

// 本地 CC0 音频负责主要反馈，WebAudio 合成音保留为解码失败时的后备。
let ctx = null
let master = null
let bgm = null
let bgmTrackId = null
let audioUnlocked = false
const activeSounds = new Set()

function outputVolume(gain = 1) {
  const s = save.settings
  const v = s.muted ? 0 : Math.min(1, Math.max(0, s.volume))
  return Math.min(1, v * gain)
}

function assetUrl(relativePath) {
  return new URL(`${ASSET_ROOT}/${relativePath}`, window.location.href).href
}

function ensureCtx() {
  if (ctx) return ctx
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.connect(ctx.destination)
  applyVolume()
  return ctx
}

export function applyVolume() {
  if (master) master.gain.value = outputVolume(0.35)
  if (bgm) bgm.volume = outputVolume(0.32)
  activeSounds.forEach((audio) => {
    audio.volume = outputVolume(audio.assetGain)
  })
}

function playBgm() {
  if (!bgm) return
  const playing = bgm.play()
  if (playing && playing.catch) playing.catch(() => {})
}

export function setBgmTrack(id) {
  const track = BGM_TRACKS.find((item) => item.id === id) || BGM_TRACKS[0]

  if (bgm && bgmTrackId === track.id) {
    if (audioUnlocked && bgm.paused) playBgm()
    return track.id
  }

  if (bgm) {
    bgm.pause()
    bgm.removeAttribute('src')
    bgm.load()
  }

  bgmTrackId = track.id
  bgm = new Audio(assetUrl(track.path))
  bgm.loop = true
  bgm.preload = 'auto'
  bgm.volume = outputVolume(0.32)
  if (audioUnlocked) playBgm()
  return track.id
}

export function getBgmState() {
  return {
    trackId: bgmTrackId,
    src: bgm?.src || '',
    paused: bgm?.paused ?? true,
    readyState: bgm?.readyState ?? 0,
    errorCode: bgm?.error?.code || 0
  }
}

function startBgm() {
  setBgmTrack(save.settings.bgmTrack)
}

function playAsset(relativePath, gain, fallback) {
  try {
    const audio = new Audio(assetUrl(relativePath))
    audio.preload = 'auto'
    audio.assetGain = gain
    audio.volume = outputVolume(gain)
    activeSounds.add(audio)

    const cleanup = () => activeSounds.delete(audio)
    audio.addEventListener('ended', cleanup, { once: true })
    audio.addEventListener('error', cleanup, { once: true })
    const playing = audio.play()
    if (playing && playing.catch) {
      playing.catch(() => {
        cleanup()
        fallback()
      })
    }
  } catch {
    fallback()
  }
}

// 浏览器要求首次用户手势后才能出声。
export function unlockAudio() {
  const c = ensureCtx()
  if (c && c.state === 'suspended') c.resume()
  audioUnlocked = true
  startBgm()
}

function tone({ freq = 440, to = freq, dur = 0.12, type = 'sine', gain = 0.6, delay = 0 }) {
  const c = ensureCtx()
  if (!c || !master) return
  const t0 = c.currentTime + delay
  const osc = c.createOscillator()
  const env = c.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur)

  // 短促的 attack/decay 包络，避免爆音
  env.gain.setValueAtTime(0.0001, t0)
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)

  osc.connect(env)
  env.connect(master)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

export const sfx = {
  eat(tier = 0) {
    playAsset(tier >= 2 ? AUDIO_ASSETS.eatLarge : AUDIO_ASSETS.eatSmall, 0.56, () => {
      const base = 660 - tier * 70
      tone({ freq: base, to: base * 1.6, dur: 0.1, type: 'triangle', gain: 0.5 })
    })
  },
  grow() {
    playAsset(AUDIO_ASSETS.grow, 0.5, () => {
      tone({ freq: 420, to: 880, dur: 0.22, type: 'sine', gain: 0.4 })
      tone({ freq: 640, to: 1180, dur: 0.2, type: 'sine', gain: 0.25, delay: 0.06 })
    })
  },
  hurt() {
    playAsset(AUDIO_ASSETS.hurt, 0.62, () => {
      tone({ freq: 260, to: 70, dur: 0.34, type: 'sawtooth', gain: 0.45 })
    })
  },
  click() {
    playAsset(AUDIO_ASSETS.click, 0.46, () => {
      tone({ freq: 520, to: 700, dur: 0.07, type: 'square', gain: 0.28 })
    })
  },
  levelUp() {
    playAsset(AUDIO_ASSETS.levelUp, 0.5, () => {
      ;[523, 659, 784].forEach((f, i) => {
        tone({ freq: f, dur: 0.14, type: 'triangle', gain: 0.3, delay: i * 0.07 })
      })
    })
  },
  gameOver() {
    playAsset(AUDIO_ASSETS.gameOver, 0.54, () => {
      ;[440, 349, 262].forEach((f, i) => {
        tone({ freq: f, to: f * 0.85, dur: 0.34, type: 'sine', gain: 0.4, delay: i * 0.16 })
      })
    })
  },
  victory() {
    playAsset(AUDIO_ASSETS.victory, 0.58, () => {
      ;[523, 659, 784, 1047].forEach((f, i) => {
        tone({ freq: f, dur: 0.24, type: 'triangle', gain: 0.34, delay: i * 0.1 })
      })
    })
  },
  record() {
    playAsset(AUDIO_ASSETS.record, 0.56, () => {
      ;[659, 784, 988, 1319].forEach((f, i) => {
        tone({ freq: f, dur: 0.18, type: 'triangle', gain: 0.32, delay: i * 0.09 })
      })
    })
  },
  bossDash() {
    playAsset(AUDIO_ASSETS.bossDash, 0.62, () => {
      tone({ freq: 180, to: 72, dur: 0.32, type: 'sawtooth', gain: 0.38 })
    })
  }
}
