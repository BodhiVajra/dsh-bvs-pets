# dsh-bvs-pets

DSH 窗口里的桌面宠物插件。

A desktop pet plugin that lives inside the DSH window.

当前内置角色为 DeepSeek：透明 WebM 动画，可拖动。她沿窗口底部自己走动，路远时改成小跑；鼠标靠近会躲开，靠在边上让不开时会阻拦。平时随机切换表情，右键可以指定一段表情或阻拦。

Currently features DeepSeek: transparent WebM animations, draggable. She walks along the bottom of the window and jogs when the trip is long, sidesteps the cursor, and blocks when she cannot move aside. She also changes expressions on her own. Right-click to play a chosen expression or the block clip.

目前仅在 DSH 窗口内运行。

Currently only runs inside the DSH window.

## Features / 功能

- 透明背景 WebM 动画 / Transparent WebM animations
- 可拖动定位 / Draggable
- 沿窗口底部自动走动，路远时小跑 / Walks along the window bottom, jogs on longer trips
- 鼠标靠近时躲避，让不开时阻拦 / Sidesteps the cursor, and blocks when she cannot move aside
- 随机切换表情 / Random expression changes
- 右键菜单选择表情或阻拦 / Right-click menu for an expression or the block clip
- 位置与显示设置本地保存，刷新后保留 / Position and display settings are saved locally and persist across refreshes

## Installation / 安装

```bash
node scripts/install.mjs --profile web
```

安装后重启 DSH。

Restart DSH after installation.

卸载 / Uninstall：

```bash
node scripts/uninstall.mjs --profile web
```

插件名称 / Plugin name：`dsh-bvs-pets`

访问路径 / Served at：`/dsh-bvs-pets`

## Local Preview / 本地预览

```bash
node scripts/smoke.mjs
node scripts/preview.mjs
```

打开 / Open：[http://127.0.0.1:8765/preview.html](http://127.0.0.1:8765/preview.html)

预览页使用棋盘格背景，可检查透明效果与动画切换。

The preview page uses a checkerboard background to check transparency and clip switching.

## Adding Expressions / 添加表情

1. 将制作好的 `<名字>.webm` 放入 `assets/deepseek/`（运行时会优先读取散装 `.webm`，无需解包即可调试）

   Put the finished `<name>.webm` into `assets/deepseek/` (loose `.webm` files take precedence at runtime)

2. 在 `pet.json` 中添加对应条目（`label`、`play`、`group`）

   Add an entry in `pet.json` (with `label`, `play`, `group`)

3. 刷新即可，无需改代码；如需打包为二进制资源包可运行 `node scripts/pack-assets.mjs deepseek --move-raw`

   Refresh the page. No code changes needed. To pack into a binary bundle, run `node scripts/pack-assets.mjs deepseek --move-raw`.

## Project Structure / 目录结构

```text
lib/index.js            # 宿主侧 / Host side
lib/pack.js             # 资源包流式解密 / Streaming asset pack reader
web/widget.js           # 页面侧 / Page side
assets/<角色>/          # 宠物资源（pet.json + pet.pack）/ Pet assets
assets/preview.html     # 本地预览页 / Local preview
scripts/install.mjs     # 安装脚本 / Install script
scripts/pack-assets.mjs # 资源打包脚本 / Asset packing script
scripts/preview.mjs     # 本地预览服务 / Local preview server
```

## Notes / 说明

仓库中已包含可直接运行的完整内容。

The repository contains everything needed to run.

## License / 协议与声明

- **源代码 / Source Code**: [MIT](./LICENSE)
- **角色视觉素材 / Character Visual Assets (`assets/**/pet.pack`)**: [Non-Commercial Fan Assets](./ASSETS_LICENSE) — 非官方同人 AI 制作素材，仅限随本插件在本地非商业运行，禁止提取、二次分发或商用；如权利人有异议请提 Issue 联系下架 / Unofficial non-commercial fan assets for local runtime use with this plugin only; extraction, redistribution, and commercial use are prohibited. Rights holders may open an issue for prompt removal.

## Roadmap

- [x] 在 DSH 窗口内运行的基础宠物（DeepSeek）

  Basic pet (DeepSeek) running inside the DSH window

- [x] 窗口内走动、小跑、躲避鼠标、阻拦

  Walking, jogging, cursor dodge, and blocking inside the window

- [ ] 更多内置角色 / More built-in characters
- [ ] 更丰富的互动（点击反应、状态联动等）

  Richer interactions (click reactions, state linkage, etc.)

- [ ] 支持显示到系统桌面 / Support for system desktop
- [ ] 更方便的角色安装与切换方式

  Easier character installation and switching

- [ ] 主题与自定义外观 / Themes and custom appearance
