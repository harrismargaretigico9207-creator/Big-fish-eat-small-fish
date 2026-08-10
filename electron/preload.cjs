'use strict'

const { contextBridge, ipcRenderer } = require('electron')

// renderer 只能看到这 5 个方法，拿不到 ipcRenderer、require、process 或任何 fs 能力。
// 每个方法都是 invoke 形式（请求-响应），renderer 无法主动订阅或广播消息。
contextBridge.exposeInMainWorld('saveAPI', {
  /** 读取存档：{ version, highScore, settings } */
  load: () => ipcRenderer.invoke('save:load'),

  /** 整体写入存档，主进程会做字段白名单校验 */
  save: (data) => ipcRenderer.invoke('save:write', data),

  /** 提交一局得分，返回 { isNewRecord, highScore } */
  submitScore: (score) => ipcRenderer.invoke('save:submit-score', score),

  /** 恢复默认设置并清空最高分 */
  reset: () => ipcRenderer.invoke('save:reset'),

  /** 存档文件位置等只读信息，便于 README 与排错 */
  getInfo: () => ipcRenderer.invoke('app:info')
})
