'use strict'

const { app } = require('electron')
const fs = require('fs')
const path = require('path')

const SAVE_VERSION = 1
const DIFFICULTIES = ['easy', 'normal', 'hard']
const BGM_TRACKS = ['aquarium', 'aquatic-city', 'deep-tones', 'the-abyss']

function defaults() {
  return {
    version: SAVE_VERSION,
    highScore: 0,
    settings: {
      volume: 0.6,
      muted: false,
      showFps: false,
      difficulty: 'normal',
      bgmTrack: BGM_TRACKS[0]
    }
  }
}

function savePath() {
  // userData：安装版写 %APPDATA%\BigFish，便携版由 main.cjs 重定向到 exe 同级目录
  return path.join(app.getPath('userData'), 'save.json')
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function toBool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

// renderer 的任何输入都视为不可信，逐字段白名单化后才落盘
function sanitize(raw) {
  const base = defaults()
  if (!raw || typeof raw !== 'object') return base

  const rawSettings =
    raw.settings && typeof raw.settings === 'object' ? raw.settings : {}

  return {
    version: SAVE_VERSION,
    highScore: Math.floor(clampNumber(raw.highScore, 0, 1e12, 0)),
    settings: {
      volume: clampNumber(rawSettings.volume, 0, 1, base.settings.volume),
      muted: toBool(rawSettings.muted, base.settings.muted),
      showFps: toBool(rawSettings.showFps, base.settings.showFps),
      difficulty: DIFFICULTIES.includes(rawSettings.difficulty)
        ? rawSettings.difficulty
        : base.settings.difficulty,
      bgmTrack: BGM_TRACKS.includes(rawSettings.bgmTrack)
        ? rawSettings.bgmTrack
        : base.settings.bgmTrack
    }
  }
}

function read() {
  const file = savePath()
  try {
    if (!fs.existsSync(file)) return defaults()
    return sanitize(JSON.parse(fs.readFileSync(file, 'utf8')))
  } catch (err) {
    // 存档损坏时不能让游戏起不来，回退默认值
    console.error('[store] read failed, using defaults:', err.message)
    return defaults()
  }
}

function write(data) {
  const clean = sanitize(data)
  const file = savePath()
  const tmp = `${file}.tmp`
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    // 先写临时文件再 rename，避免写入中途断电留下半个 JSON
    fs.writeFileSync(tmp, JSON.stringify(clean, null, 2), 'utf8')
    fs.renameSync(tmp, file)
    return { ok: true, data: clean }
  } catch (err) {
    console.error('[store] write failed:', err.message)
    return { ok: false, error: err.message, data: clean }
  }
}

function submitScore(score) {
  const current = read()
  const value = Math.floor(clampNumber(score, 0, 1e12, 0))
  const isNewRecord = value > current.highScore
  if (isNewRecord) {
    current.highScore = value
    write(current)
  }
  return { ok: true, isNewRecord, highScore: current.highScore }
}

function resetAll() {
  return write(defaults())
}

module.exports = { read, write, submitScore, resetAll, savePath, defaults }
