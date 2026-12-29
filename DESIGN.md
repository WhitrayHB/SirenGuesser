---
name: SirenGuesser
description: 线框声波、黑胶唱机和单手猜歌界面
colors:
  signal: "#ffce20"
  accent: "#ffe37e"
  ground: "#101114"
  panel: "#141619f2"
  field: "#303338"
  hover: "#44484e"
  ink: "#f7f8fa"
  muted: "#c0c4c9"
  edge: "#606468"
  positive: "#81e6c2"
  negative: "#ff9c8e"
  focus: "#7cdbff"
typography:
  cover:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "clamp(38px, 5.25vw, 94px)"
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: ".005em"
  headline:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "clamp(25px, 2.1vw, 34px)"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: ".035em"
  title:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.45
  help:
    fontFamily: '"Instrument Sans", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  control: "0px"
  disc: "50%"
spacing:
  inset: "clamp(24px, 2.1vw, 36px)"
  inset-mobile: "clamp(16px, 4.6vw, 24px)"
  safe: "max(12px, env(safe-area-inset-bottom))"
components:
  button-primary:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.ground}"
    padding: "10px 18px"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.accent}"
    textColor: "#070c0f"
  button-secondary:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    padding: "0 16px"
  button-quiet:
    textColor: "{colors.muted}"
  search:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    padding: "8px 13px"
  navigation:
    textColor: "{colors.ink}"
    backgroundColor: "#0c0e11d9"
    padding: "0 20px"
  mode-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    padding: "10px 5px"
  answer-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    padding: "9px 14px"
  start:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.ground}"
    width: "100%"
---

# Design System: SirenGuesser

## Overview

**Creative North Star: "线框声波与黑胶唱机"**

开局时，全屏坐标网格上铺开冷银色与信号黄交织的线框声波。十字标记和带刻度的同心圆弧呼应唱片的轮廓。标题下方列出当前题库、实际题数、片段长度和作答时长。切换模式或题库时，规则和可用曲目数随之更新。

答题、编辑题库和结算时降低纹理对比度，突出唱机、曲目和得分。玩家可以点唱片播放或暂停，查看题号、倒计时和得分，再选择答案。

**Key Characteristics:**
- 线框声波与游戏标题靠左，模式、设置和开始按钮在右侧纵向排列。
- 白底和对勾标出选择，信号黄突出本步操作。
- 手机竖屏按上下顺序展示声波纹理和设置，答题时将播放、重听和提交集中到底部。

## Colors

### Primary

信号黄串联线框声波、标题中的「猜歌」、唱片盘标、进度和主按钮。主按钮悬停时变为浅黄。

**选择与判分** 已选歌名和分类采用白底黑字，左侧加黄条，右侧显示对勾。提交后，薄荷绿表示正确，珊瑚红表示错误，浅黄表示部分得分。珊瑚红也提醒玩家时间紧迫或导入失败。

### Neutral

炭黑打底，半透明深灰面板承托文字。钢灰区分可操作项，冷白显示主要文字，雾灰用于说明。天蓝轮廓标出键盘焦点。

## Typography

Instrument Sans 用于英文与数字，中文依次使用苹方和微软雅黑系列。计时和分数使用等宽数字，读数变化时保持对齐。

### Hierarchy

桌面封面标题用大号粗体，英文副题与波形图标排在上方。模式和设置标题各带一个较小的英文标签。答题时，曲目名允许换行，得分数值比说明文字更醒目。

## Layout

桌面封面右侧分为模式、对局设置和开始按钮三块。模式和参数各排三列，题库选择框占两列。答题主区宽度为视口的 92%，上限 1190px，唱机与答题面板并排。

手机竖屏宽度不超过 760px 时改为单列，导航仅显示图标。低矮横屏把封面和设置分置左右，缩小图标并压缩组间留白。进度条吸顶，开始与交卷栏贴底，题库操作栏固定在安全区内。选填弹窗从底部展开，结果区随软键盘上方的可见高度调整。

## Elevation & Depth

桌面封面面板用浅投影分隔背景纹理和文字。答题、题库和结算面板使用 `0 12px 34px #06070940` 投影，手机端取消投影。弹窗投影更深，遮罩模糊 6px。

## Shapes

唱片和点击区同为圆形。按钮、开关、下拉框和搜索框保留直角。标题左侧采用黄色竖线，开始按钮右侧的斜纹与分段进度条呼应。

## Components

- **按钮** 开始按钮横跨整行，双箭头靠右。筛选与导出使用描边按钮，恢复默认使用文字按钮。主按钮禁用时变为灰底。
- **导航与表单** 导航使用深色半透明底，悬停时变为白底黑字。选中「从歌曲开头播放」时，开关滑块右移，底色变黄。
- **模式与答案** 已选模式右上角显示黄色折角与对勾，底边亮黄。四选一的字母标在方块内。分类支持多选。
- **题库** 筛选条件与曲目列表分栏排列。列表上方的白底计数栏在滚动时保持可见，显示匹配数和已选数。
- **唱机** 播放时唱片每 6 秒转一圈，反光层固定。唱针围绕轴承旋转，过渡 0.6 秒。系统要求减少动态效果时关闭动画和过渡。

## Do's and Don'ts

### Do:

- **Do** 为底部操作栏预留系统安全区。
- **Do** 在窄屏保留题号、时间和得分，必要时隐藏分段进度。

### Don't:

- **Don't** 在交卷前用颜色暗示答案正误。
- **Don't** 让网格和声波干扰标题或设置的阅读。
