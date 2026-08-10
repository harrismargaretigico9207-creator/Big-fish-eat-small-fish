# 大鱼吃小鱼素材说明

这套素材包含普通鱼、背景与特效图片，以及新增的 6 张玩家进化形态、1 张大白鲨和 3 张特殊捕食者图片。`raw/` 保留原始文件，游戏只加载处理后的透明 PNG。

## 目录

```text
assets/fish-game/
  sprites/
    player-stage-01.png
    player-stage-02.png
    player-stage-03.png
    player-stage-04.png
    player-stage-05.png
    player-stage-06.png
    great-white-shark.png
    barracuda.png
    hammerhead.png
    anglerfish.png
    player-fish.png # 旧版玩家图，运行时不再加载
    small-fish-01.png
    small-fish-02.png
    small-fish-03.png
    small-fish-04.png
    medium-fish-01.png
    medium-fish-02.png
    medium-fish-03.png
    medium-fish-04.png
    large-fish-01.png
    large-fish-02.png
  backgrounds/
    game-background-clean.png
    menu-background.png
    key-art.png
  decorations/
    ocean-decorations.png
    # 12 个已裁切装饰组合
  effects/
    game-effects.png
    extra-effects.png
    sparkle.png
    growth-ring.png
    score-burst.png
    invincible-ring.png
    bubble-pop.png
    bubble-trail.png
    hit-flash-a.png
    hit-flash-b.png
    danger-flash.png
    water-splash.png
    water-swirl.png
  icons/
    fish-game-icon.png
    fish-game-icon.ico
  raw/
    barracuda-source.png
    hammerhead-source.png
    anglerfish-source.png
    # 其他用户原图备份，不直接加载
```

## 素材分类

| 文件 | 用途 | 原图来源 | 备注 |
|---|---|---|---|
| `sprites/player-stage-01..06.png` | 玩家六个进化形态 | 用户新增 6 张图 | 已去除绿/白背景、紧裁剪并保留透明边距 |
| `sprites/great-white-shark.png` | 每局唯一大白鲨 | 用户新增大白鲨图 | 固定形态；只有玩家最终形态可吞噬 |
| `sprites/barracuda.png` | 特殊捕食者：梭鱼猎手 | `raw/barracuda-source.png` | 第三形态解锁；700ms 预警后锁定纵向位置并以 350px/s 冲刺 |
| `sprites/hammerhead.png` | 特殊捕食者：锤头鲨 | `raw/hammerhead-source.png` | 第四形态解锁；持续追踪玩家，最终形态才可吞噬 |
| `sprites/anglerfish.png` | 特殊捕食者：巨型鮟鱇鱼 | `raw/anglerfish-source.png` | 第三形态解锁；200px 光域内将玩家移动倍率降至 0.62 |
| `sprites/player-fish.png` | 旧版玩家鱼 | 第 2 张图 | 保留兼容备份，当前游戏不加载 |
| `sprites/small-fish-01.png` | 小鱼 | `image(1).jpg` | 黄色条纹鱼 |
| `sprites/small-fish-02.png` | 小鱼 | `image(2).jpg` | 粉色条纹鱼 |
| `sprites/small-fish-03.png` | 小鱼 | `image(3).jpg` | 紫色斑点鱼 |
| `sprites/small-fish-04.png` | 小鱼 | `image(4).jpg` | 薄荷绿色鱼 |
| `sprites/medium-fish-01.png` | 中鱼 | `image(5).jpg` | 深青色、橙色腹部 |
| `sprites/medium-fish-02.png` | 中鱼 | 新增图 1 | 酒红色、橙色鱼鳍 |
| `sprites/medium-fish-03.png` | 中鱼 | 新增图 2 | 蓝色、紫红色腹部 |
| `sprites/medium-fish-04.png` | 中鱼 | 新增图 3 | 紫色、金色鱼鳍 |
| `sprites/large-fish-01.png` | 大鱼 | `image(6).jpg` | 深蓝鳞片、红色鱼鳍 |
| `sprites/large-fish-02.png` | 大鱼 | `image(7).jpg` | 紫色鳞片、蓝色鱼鳍 |
| `backgrounds/menu-background.png` | 菜单背景 | 第 10 张图 | 中间留白较多，但已烘焙一条小鱼和一条远景大鱼；只建议用于菜单 |
| `backgrounds/game-background-clean.png` | 主游戏背景 | 新增图 1 | 不含鱼，优先用于实际游戏场景 |
| `backgrounds/key-art.png` | 宣传图/结算背景 | 第 1 张图 | 多条鱼已合成在背景中，不要用于碰撞游戏场景 |
| `effects/game-effects.png` | 特效图集 | 第 11 张图 | 2×2 图集，已额外切成 4 个独立特效 |
| `decorations/ocean-decorations.png` | 海底装饰图集 | 新增图 2 | 已去除洋红背景，并裁成 12 个装饰组合 |
| `effects/extra-effects.png` | 额外特效图集 | 新增图 3 | 已去除洋红背景，并裁成 7 个独立特效 |
| `icons/fish-game-icon.png` | 应用图标 | 新增图 4 | 1024×1024 PNG |
| `icons/fish-game-icon.ico` | Windows 图标 | 新增图 4 | Electron Builder 可直接使用 |

特殊捕食者由 `src/config.js` 的独立调度器控制，不进入普通鱼随机池：第三形态刷新梭鱼与鮟鱇鱼，第四形态加入锤头鲨，第五形态最多同时出现两条，最终形态最多同时出现三条。三张 PNG 通过 `predator-barracuda`、`predator-hammerhead`、`predator-anglerfish` 作为可选覆盖；若文件缺失或解码失败，`src/art/textures.js` 会生成对应的 `fish-barracuda`、`fish-hammerhead`、`fish-anglerfish` 程序化剪影。

## 特效图集切片

`game-effects.png` 原尺寸为 `1536×1024`，按 2×2 网格切片，每格 `768×512`：

```text
左上 sparkle.png          吃鱼/得分闪光
右上 growth-ring.png      成长光环
左下 score-burst.png      高分爆发
右下 invincible-ring.png  无敌或受击保护光环
```

## 接入建议

1. Phaser 加载 `sprites/` 下处理后的透明 PNG，不得直接加载 `raw/` 原图。
2. 玩家第 4、5 形态原图朝左，其余形态朝右；大白鲨原图朝右，运行时通过 `baseFacing` 决定翻转。
3. 玩家六形态显示宽度为 `84/145/195/300/380/720px`，大白鲨为 `720px`；只有最终形态可吞噬大白鲨。
4. 玩家、普通鱼和大白鲨碰撞体以 PNG 的 alpha 可见边界为基准，不直接使用整张图片；透明留白、尾鳍和背鳍不参与判定。三种特殊捕食者使用独立的 `combatSize`/`combatHeight` 配置，避免不同生成图的透明边距改变难度。
5. 主游戏场景使用 `game-background-clean.png`；`menu-background.png` 只用于菜单或暂停界面。
6. `key-art.png` 适合结算页、加载页或宣传展示，不要从中裁鱼作为游戏实体。
7. 特效 PNG 需要以透明纹理加载，播放时使用缩放、旋转和淡出动画。
8. 特殊捕食者显示宽度为梭鱼 `380px`、锤头鲨 `440px`、鮟鱇鱼 `360px`；其减速参数为半径 `200px`、移动倍率 `0.62`。图片只是可选外观覆盖，缺失时必须保留程序化纹理回退。

## 当前状态

- 鱼类使用单帧透明 PNG，游动由左右翻转、正弦起伏和程序运动完成。
- 4 首 BGM 与水花、气泡、吃鱼、生物、受伤、UI、胜利等 CC0 音效已整理在 `audio/`。
- 六个玩家形态、唯一大白鲨、10 张普通鱼、3 张特殊捕食者、背景、装饰、特效和图标均已满足当前玩法。

## 处理记录

- `raw/` 中的原图未修改。
- 三种特殊捕食者的生成原图保留为 `raw/*-source.png`，运行版本分别输出到 `sprites/barracuda.png`、`sprites/hammerhead.png` 和 `sprites/anglerfish.png`。
- 新增玩家形态与大白鲨的绿/白背景已去除，孤立水印已剔除，四角透明度均为 0。
- 特效图已保留完整图集，并额外输出 4 个切片文件。
- 生成素材时应保留透明通道，不要重新导出为 JPG。
