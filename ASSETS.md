# 素材说明

## 运行方式

全部运行时素材位于 `public/assets/fish-game/`，Vite 构建后原样进入 `dist/assets/fish-game/`。代码只使用相对根路径：

```js
export const ASSET_ROOT = './assets/fish-game'
```

素材、音频和 UI 图标均从应用安装包本地加载，不使用 CDN、远程 URL 或本地绝对路径。`raw/` 只保存原始备份，运行代码没有任何引用。

## 目录

| 目录 | 用途 |
| --- | --- |
| `sprites/` | 玩家鱼、13 张普通 NPC 鱼图、3 条特殊捕食者与大白鲨透明 PNG |
| `backgrounds/` | 游戏、菜单、结算背景 |
| `decorations/` | 场景边缘装饰及原始图集 |
| `effects/` | 吃鱼、成长、受击、无敌、新纪录特效 |
| `icons/` | PNG 与 Windows ICO 程序图标 |
| `audio/` | CC0 背景音乐与操作、角色、水体音效 |
| `ui-icons/` | CC0 SVG 图标库，游戏只预加载实际使用的 10 个图标 |
| `raw/` | 原图备份，不参与运行时加载 |

## 鱼类映射

普通鱼继续使用 `src/config.js` 的六档逻辑半径、分值、速度和难度权重：

| 逻辑鱼种 | 图片 | 默认朝向 | 显示宽度 |
| --- | --- | --- | --- |
| 鱼苗 | `small-fish-01/02.png` | 右 | 55px |
| 孔雀鱼 | `small-fish-03/04.png` | 右 | 82px |
| 鲈鱼 | `medium-fish-01.png` | 右 | 150px |
| 石斑鱼 | `grouper.png` | 右 | 164px |
| 马鲛鱼 | `spanish-mackerel.png` | 右 | 150px |
| 金枪鱼 | `medium-fish-03.png` | 右 | 200px |
| 鬼头刀 | `mahi-mahi.png` | 右 | 206px |
| 鲨鱼 | `large-fish-01.png` | 左 | 280px |
| 深海巨兽 | `large-fish-02.png` | 左 | 360px |
| 大白鲨（每局唯一） | `great-white-shark.png` | 右 | 720px |

特殊捕食者使用独立事件调度，不参与普通鱼加权随机池：

| 捕食者 | 图片 | 显示宽度 | 关键参数 | 刷新阶段与行为 |
| --- | --- | ---: | --- | --- |
| 梭鱼猎手 | `sprites/barracuda.png` | 380px | `combatSize: 342`，预警 `700ms`，冲刺 `385px/s` | 冲刺 1.6-1.9s 后疲劳 1.5s；第五形态只能从疲劳梭鱼背后同向追击吞噬 |
| 锤头鲨 | `sprites/hammerhead.png` | 440px | `combatSize: 390`，横移 `145px/s`，追踪上限 `135px/s` | 第四形态解锁；持续追踪玩家纵向位置；只有最终形态可吞噬 |
| 巨型鮟鱇鱼 | `sprites/anglerfish.png` | 360px | `combatSize: 310`，外圈 `280px`，核心 `200px/0.62` | 最多两只，减速取最强值；30s 后闪烁加速游出边界；第五形态可吞噬 |

三张生成图的原始来源分别保留在 `raw/barracuda-source.png`、`raw/hammerhead-source.png` 和 `raw/anglerfish-source.png`；运行时只加载 `sprites/` 下的处理后 PNG。

玩家使用六张独立形态图；每次进化同时更新显示宽度、逻辑半径与碰撞体：

| 形态 | 图片 | 分数阈值 | 默认朝向 | 显示宽度 | 逻辑半径 |
| --- | --- | ---: | --- | ---: | ---: |
| 1 | `player-stage-01.png` | 0 | 右 | 84px | 22 |
| 2 | `player-stage-02.png` | 90 | 右 | 145px | 34 |
| 3 | `player-stage-03.png` | 280 | 右 | 195px | 50 |
| 4 | `player-stage-04.png` | 700 | 左 | 300px | 78 |
| 5 | `player-stage-05.png` | 1500 | 左 | 380px | 120 |
| 6（最终） | `player-stage-06.png` | 3200 | 右 | 720px | 190 |

`src/assets.js` 记录现有玩家、普通鱼和大白鲨 PNG 的 alpha 可见边界，包括石斑鱼、马鲛鱼和鬼头刀。实体碰撞体取可见边界内约 72%×55% 的鱼身区域，翻转时同步镜像偏移；尾巴、鱼鳍和透明边缘不参与碰撞。三种特殊捕食者使用配置中的 `combatSize`/`combatHeight` 保持不同生成图之间的命中公平。普通鱼使用可见鱼身宽度与中性带判定；大白鲨使用终局权限判定，只有玩家第 6 形态可以吞噬。

## 场景与特效

- `game-background-clean.png`：Game，完整覆盖 1280×720。
- `menu-background.png`：Menu 和 Pause。
- `key-art.png`：Result，使用覆盖裁切。
- `sparkle.png` + `water-splash.png`：吃鱼。
- `growth-ring.png`：成长。
- `hit-flash-a/b.png`：普通与强烈受击。
- `invincible-ring.png`：短暂无敌。
- `score-burst.png`：新纪录。

独立装饰 PNG 只放在场景底部和两侧，深度低于鱼类且没有物理体。

## 音频与图标

游戏提供 4 首可切换的循环 BGM：`aquarium.mp3`、`aquatic-city-vanished.mp3`、`deep-tones.mp3` 和 `the-abyss.mp3`，并使用点击、吃鱼、成长、受击、升级、失败、胜利和新纪录提示音。HTML Audio 播放失败时回退到原有 WebAudio 合成音。

UI 仅加载播放、暂停、设置、刷新、音量、静音、主页、退出、返回和奖杯图标，不会预加载整个 SVG 图标库。Windows 窗口与打包后的 exe 使用 `icons/fish-game-icon.ico`。

音频和 UI 图标采用 CC0 1.0，许可证副本位于素材目录内；汇总见 `THIRD_PARTY_NOTICES.md`。

## 后备与验收

`src/art/textures.js` 和 `src/art/background.js` 仍能生成后备纹理。Boot 记录图片加载错误但不会因此卡死。三种特殊捕食者的 `predator-barracuda`、`predator-hammerhead`、`predator-anglerfish` 是可选图片覆盖；缺失或解码失败时自动使用 `fish-barracuda`、`fish-hammerhead`、`fish-anglerfish` 程序化剪影，玩法参数和碰撞不受影响。

最终 Electron 截图覆盖 Menu、Settings、Game、Pause、Result、第四形态遭遇大白鲨、最终形态对比，以及三种特殊捕食者同屏的 `three-predators-1280x720.png` 和 `three-predators-800x450.png`。绿色和洋红关键色像素检查均为 0，素材透明背景未显示出来。
