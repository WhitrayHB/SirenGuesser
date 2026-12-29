---
name: SirenGuesser
description: 明日方舟 PRTS × 塞壬唱片工业战术终端猜歌界面
colors:
  cyan: "#22BBFF"
  cyan-bright: "#5CD0FF"
  cyan-deep: "#0E7AB8"
  amber: "#F4C61B"
  bg-void: "#0A0C10"
  bg-ground: "#0F1218"
  bg-panel: "#151921"
  bg-elevated: "#1B212C"
  bg-inset: "#10141B"
  bg-hover: "#222936"
  edge: "#323B49"
  slab-bg: "#EEF1F5"
  slab-ink: "#0C0F14"
  slab-muted: "#46505E"
  ink: "#F2F5F9"
  muted: "#9BA6B5"
  dim: "#828D9E"
  positive: "#36D6A3"
  negative: "#FF6B63"
  focus: "#5CD0FF"
typography:
  cover:
    fontFamily: '"Barlow", "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "clamp(42px, 5vw, 84px)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.015em"
  display:
    fontFamily: '"Barlow Condensed", "Barlow", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "clamp(28px, 2.3vw, 56px)"
    fontWeight: 700
    lineHeight: 1.05
  headline:
    fontFamily: '"Barlow", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "clamp(24px, 2vw, 32px)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: ".02em"
  title:
    fontFamily: '"Barlow", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: '"Barlow", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
  mono:
    fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace'
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.35
rounded:
  control: "0px"
  disc: "50%"
spacing:
  inset: "clamp(22px, 2vw, 32px)"
  inset-mobile: "clamp(16px, 4.4vw, 24px)"
  safe: "max(12px, env(safe-area-inset-bottom))"
components:
  button-primary:
    backgroundColor: "{colors.cyan}"
    textColor: "{colors.bg-void}"
    padding: "10px 20px"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.cyan-bright}"
    textColor: "{colors.bg-void}"
  button-secondary:
    backgroundColor: "{colors.bg-inset}"
    textColor: "{colors.ink}"
    padding: "0 16px"
  navigation:
    textColor: "{colors.ink}"
    backgroundColor: "{colors.bg-inset}"
    padding: "0 16px"
  mode-selected:
    backgroundColor: "{colors.slab-bg}"
    textColor: "{colors.slab-ink}"
    padding: "12px 6px"
  answer-selected:
    backgroundColor: "{colors.slab-bg}"
    textColor: "{colors.slab-ink}"
    padding: "9px 14px"
  start:
    backgroundColor: "{colors.cyan}"
    textColor: "{colors.bg-void}"
    width: "100%"
---

# Design System: SirenGuesser

## Overview

**Creative North Star: "PRTS 战术声学终端 × 塞壬唱片黑胶唱机"**

以《明日方舟》罗德岛 PRTS 系统与塞壬唱片（Monster Siren Records）的工业美学为视觉基准：冷峻的曜石炭黑底盘、清晰的骨白板面反差、高辨识度的罗德岛青（`#22BBFF`）作为主操作与信号色、战术琥珀金（`#F4C61B`）作为黑胶盘标与得分遥测色，配以四角 L 型准星角标、菱形章节标记与 45° 右下斜切角主按钮。

**Key Characteristics:**
- 左侧为精密 PRTS 双迹线示波器与旋转菱形刻度准星，右侧为带 L 型角标的模块控制台。
- 选中状态使用骨白板面配青色底边与对勾，提交前不以颜色暗示正误。
- 所有英文数字与遥测参数均使用自托管的 Barlow、Barlow Condensed 与 JetBrains Mono，零外部 CDN 依赖。

## Colors

### Primary & Signal
- **罗德岛青 (`#22BBFF` / hover `#5CD0FF`)**：主操作按钮、顶部导航线、示波器主迹线、进度条当前段、播放状态、焦点轮廓与激活下划线。
- **战术琥珀金 (`#F4C61B`)**：黑胶唱片中心盘标、实时得分读数、可选曲目数与部分得分提示。

### Surfaces & Light Slab
- **曜石炭黑底盘 (`#0A0C10` / `#0F1218` / `#151921` / `#1B212C` / `#10141B`)**：哑光分层的终端模块与输入槽。
- **骨白对比板 (`#EEF1F5` 底 / `#0C0F14` 字)**：已选模式、已选答案与分类、题库计数吸顶栏与结算报告抬头。

### Semantic Status
- **正确 (`#36D6A3`)**、**错误/紧急/负分 (`#FF6B63`)**、**部分得分 (`#F4C61B`)**、**正文冷白 (`#F2F5F9`)**、**次要雾灰 (`#9BA6B5`)**、**禁用/留空 (`#828D9E`)**。

## Typography

- **UI 与正文**：`Barlow`（自托管 400–700 Latin）搭配 `Noto Sans SC / PingFang SC / Microsoft YaHei`。
- **显示数字与标题**：`Barlow Condensed`（自托管 600–700 Latin）用于题号、大字号得分、英文微标签与战绩图主分。
- **等宽数据**：`JetBrains Mono`（自托管可变字重 Latin）严格用于计时器、得分、CID、坐标与按键提示 `<kbd>`。

## Shapes & Elevation

- 控件保持直角与锐利几何边框，主按钮（`.primary`、`#startGame`、`#play`）采用 45° 右下斜切角（`clip-path`）。
- 章节标题统一采用罗德岛旋转菱形符号（`8px × 8px`，`45deg`），核心模块附带四角 L 型准星角标。
- 避免彩色发光阴影与文字描边，使用中性暗部投影建立空间层次。

## Components

- **开局页**：主标题位于左侧下方，副标排在主标题之下（不使用标题上方眉标），下方为琥珀顶边遥测摘要条。右侧为模式选择、对局设置与带斜纹和双箭头的斜切青色启动键。
- **黑胶唱机**：保留 6 秒旋转黑胶与 0.6 秒唱针过渡，外圈增加青色方位角刻度与十字准星，盘标采用琥珀金压片质感，唱头采用罗德岛青点缀。
- **题库编辑器**：吸顶控制栏、分类多选骨白切换块、吸顶骨白匹配计数栏、带框等宽 CID 标签与移动端底部固定操作栏。
- **结算与分享**：骨白倾斜暗纹抬头栏、摘要/逐题复盘双视图、PRTS 风格 1080×1350 PNG 战绩分享图预览与下载/分享。

## Do's and Don'ts

### Do:
- **Do** 为手机端底部操作栏保留安全区与顺手的大触控热区。
- **Do** 在交卷前仅用骨白板面与青色标记选中项，绝不透露正误。

### Don't:
- **Don't** 在标题上方叠加眉标，也不要给主按钮添加霓虹发光或给大字添加描边。
- **Don't** 向静态站引入外部字体或 CDN 资源，保持 `docs/` 单文件发布纯净。
