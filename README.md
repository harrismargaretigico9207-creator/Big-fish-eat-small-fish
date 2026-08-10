# 大鱼吃小鱼 · BigFish（Windows 桌面版）

Electron + Vite + Phaser 3 实现的桌面小游戏。**完全离线**：不访问任何 CDN、远程图片或远程接口。鱼、背景、装饰、特效、UI 图标和 CC0 音频全部随安装包本地分发；程序化纹理与 WebAudio 合成音保留为加载失败时的后备。

## 下载

Windows 用户可从本仓库的 **Releases** 页面下载：

| 文件 | 说明 |
| --- | --- |
| `BigFish-Setup-1.0.0-x64.exe` | NSIS 安装版，可选安装目录，创建桌面与开始菜单快捷方式 |
| `BigFish-Portable-1.0.0-x64.exe` | 便携版，单文件双击即玩，不写注册表 |
| `BigFish-v1.0.0-Windows-x64.zip` | 两种版本及中文使用说明的合集 |

可执行文件和 ZIP 体积超过 GitHub 普通 Git 文件限制，因此只作为 Release 附件发布，不纳入源码提交。目标机器**不需要**安装 Node.js。

## 玩法

控制自己的鱼，吃掉比你小的鱼来长大。撞上比你大的鱼会掉一条命，命数耗尽游戏结束。

- 移动：`WASD` / 方向键（仅键盘控制）
- 暂停：`ESC` 或 `P`（窗口失焦时自动暂停）
- 开始 / 再来一局：`Enter`

鼠标指针不会控制玩家移动；鼠标只用于点击菜单和设置界面。

吞食与受击统一比较素材透明边界内的可见鱼身宽度：不超过玩家约 2% 的鱼可以吃，大出 12% 才会造成伤害，中间保留中性带，避免透明尾巴和鱼鳍造成误判。每 24 秒难度提升一级（最高 10 级），生成节奏逐步加快。

普通鱼包含九个独立物种。第一形态会面对鲈鱼（均衡游动）、石斑鱼（慢速堵路）和马鲛鱼（高速直线穿场）三种天敌；第二形态后加入金枪鱼和鬼头刀。轻松/普通/困难的前期危险鱼刷新率分别为 `14% / 26.5% / 34%`，同时上限为 `1 / 2 / 3`；普通难度开局固定放置 1 条距玩家至少 400px 的危险鱼，困难为 1-2 条。玩家在 `0 / 90 / 280 / 700 / 1500 / 3200` 分切换六个独立形态。最终形态才可以吞噬大白鲨并获胜。普通鱼群上限为 32 条；玩家成长后最高速度会从 340 降到 245，后期仍需持续走位避险。

三种特殊捕食者不进入普通鱼随机池，由独立事件调度器按形态解锁。梭鱼保留 700ms 预警，以 385px/s 冲刺 1.6-1.9 秒后进入 1.5 秒、145-165px/s 的疲劳窗口；第五形态只有同向追到疲劳梭鱼背后才能吞食，正面或侧面仍会受伤，最终形态则不限方向。巨型鮟鱇鱼使用 280px 外圈和 200px 核心渐进减速，核心最低倍率 0.62；30 秒后闪烁并加速离场，不会在屏内瞬间消失。等级越高越可能间隔 1.5-2.5 秒出现第二只鮟鱇鱼，两片光域不叠乘。锤头鲨继续纵向追踪；大白鲨与特殊捕食者事件互斥。

## 源码开发

```bash
npm ci               # 按 package-lock.json 安装依赖
npm run dev          # 浏览器里开发调试（http://localhost:5173）
npm run desktop:start # 构建后用 Electron 打开桌面窗口
npm run desktop:build # 打包 Windows x64 安装版 + 便携版
```

运行 `npm run check` 可依次执行离线与安全静态审计以及 Vite 构建。打包产物写入本机 `release/`，该目录已从 Git 仓库排除。

本项目的打包配置固定使用 `node_modules/electron/dist` 作为 Electron 来源，采用 `store` 压缩以降低 Windows 低内存机器上的打包峰值，并用 `signExecutable: false` 跳过代码签名但保留图标与版本资源编辑。产物未进行代码签名，首次运行时 Windows SmartScreen 可能显示未知发布者提示；这不影响离线运行。

## 存档

本地 JSON，保存最高分、音量、静音、背景音乐、帧率显示与难度设置。

- 安装版：`%APPDATA%\BigFish\save.json`
- 便携版：exe 同级目录下 `BigFish-Data\save.json`（拷走文件夹就带走进度）

写入采用「先写 `.tmp` 再 rename」的原子方式，避免中途断电留下半个 JSON；存档损坏时自动回退默认值，不会导致游戏起不来。设置里的「重置存档与最高分」可恢复初始状态。

## 安全模型

Renderer 拿不到 Node.js。主进程开启 `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，preload 通过 `contextBridge` 只暴露五个方法：

```js
window.saveAPI = {
  load(),              // 读存档
  save(data),          // 整体写入
  submitScore(score),  // 提交一局得分，返回 { isNewRecord, highScore }
  reset(),             // 恢复默认
  getInfo()            // 版本 / 存档路径等只读信息
}
```

全部是 `invoke` 形式的请求-响应，renderer 无法主动广播或订阅 IPC，也拿不到 `require`、`process` 或任何文件系统能力。主进程对写入数据做逐字段白名单校验（数值 clamp、布尔与枚举检查），renderer 的输入一律视为不可信。

页面侧另有 CSP 限制为 `default-src 'self'`，并拦截所有窗口跳转与新窗口打开，杜绝意外的外部导航。

## 项目结构

```
fish-game/
├─ public/assets/fish-game/ 本地图片、音频、UI 图标和许可证
├─ electron/
│  ├─ main.cjs        主进程：窗口、IPC 注册、便携版路径重定向、导航拦截
│  ├─ preload.cjs     contextBridge 白名单 API
│  └─ store.cjs       JSON 存档读写 + 字段校验 + 原子写入
├─ src/
│  ├─ main.js         Phaser 游戏实例与场景注册
│  ├─ config.js       调色板、鱼类数据、玩家参数、难度曲线
│  ├─ assets.js       本地素材路径、鱼类外观映射和朝向配置
│  ├─ save.js         存档适配层（Electron / localStorage 双通道）
│  ├─ audio.js        本地 BGM、音效播放与 WebAudio 后备
│  ├─ ui.js           按钮、数值调节、面板等通用控件
│  ├─ hud.js          游戏内 HUD
│  ├─ art/
│  │  ├─ textures.js  程序化后备鱼类、气泡、爱心纹理
│  │  ├─ background.js 图片背景、边缘装饰和程序化后备背景
│  │  └─ effects.js   吃鱼、成长、受击和新纪录图片特效
│  ├─ entities/
│  │  ├─ Player.js    玩家鱼：加速度移动、成长、无敌帧
│  │  ├─ Fish.js      NPC 鱼：随机游动、对象池复用、加权生成
│  │  └─ Predator.js  特殊捕食者：预警冲刺、追踪与减速光域
│  └─ scenes/
│     ├─ Boot.js      加载本地素材 + 准备后备纹理 + 读存档
│     ├─ Menu.js      图片背景、标题与设置
│     ├─ Game.js      玩法主循环
│     ├─ Pause.js     暂停覆盖层
│     └─ Result.js    结算
├─ index.html
├─ vite.config.mjs
└─ package.json
```

另见 [ASSETS.md](ASSETS.md)（素材说明）、[TEST-REPORT.md](TEST-REPORT.md)（测试报告）、[CHANGELOG.md](CHANGELOG.md)（更新记录）与 [LICENSE](LICENSE)（MIT 许可证）。

## 实现要点

**为什么 `base: './'`** —— 打包后 Electron 用 `file://` 加载 `index.html`，Vite 默认的绝对路径 `/assets/...` 会解析到磁盘根目录而 404。

**本地素材与后备机制** —— 所有运行路径统一从 `./assets/fish-game` 读取，Vite 将素材复制到 `dist`，Electron 通过 `file://` 本地加载。三种特殊捕食者的可选生成图分别是 `sprites/barracuda.png`、`sprites/hammerhead.png`、`sprites/anglerfish.png`，原图备份位于 `raw/barracuda-source.png`、`raw/hammerhead-source.png`、`raw/anglerfish-source.png`。这些文件作为 `predator-*` 可选覆盖；图片缺失或解码失败时，Boot 仍会进入游戏并由 `src/art/textures.js` 生成 `fish-barracuda`、`fish-hammerhead`、`fish-anglerfish` 程序化剪影。

**鱼类外观映射** —— 13 张普通 NPC 鱼图、3 张特殊捕食者图、6 张玩家形态图和 1 张大白鲨图全部从本地加载。石斑鱼、马鲛鱼和鬼头刀使用各自的专属 PNG；每个玩家形态同时配置分数阈值、显示宽度、逻辑半径和 `baseFacing`。

**对象池** —— NPC 鱼通过 `getFirstDead()` 复用，上限 32 条；特殊捕食者预置 2 条梭鱼、1 条锤头鲨和 2 条鮟鱇鱼，大白鲨保持每局唯一对象，避免持续 new 造成 GC 抖动。

**按钮交互** —— 菜单、设置、暂停和结算按钮使用独立 Phaser `Zone` 作为命中层，视觉 Container 不参与命中计算；按下只改变反馈，抬起才确认，避免缩放动画或场景切换造成漏点。

**物理体贴合** —— 每张 PNG 的 alpha 可见边界都记录在 `src/assets.js`；Arcade 碰撞体以该边界内约 72%×55% 的鱼身主体为基准，并在翻转时同步镜像偏移。吞食、受击和 HUD 提示共用可见鱼身宽度，玩家进化时显示尺寸与判定同步切换。
