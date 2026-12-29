---
version: 1
slug: "web-index-html"
primary_target: "web/index.html"
related_targets: ["web/client.js","web/ui.css","web/setup.css","web/setup.js","web/library.js"]
---

# 开局与选曲

Mode Operate. 在现有游戏页面加入开局状态，供中文玩家在听题前确定玩法和曲目范围。保留播放、答题、复盘与 GitHub Pages 的静态构建。

## Direction contract

**THESIS** 玩家在唱机上准备一局。先选模式和题库，按下播放才开始。

**OWN-WORLD** 在夜间戴耳机使用电脑或手机时，沿用炭黑唱机、橙色唱标、现有字体与温暖的主按钮。选中、不可用、报错和焦点状态可区分。

**STORY** 选择模式时立刻看见计分差异和可选曲数。需要时再展开筛选、核对列表和交换题库，回到原位置开始游戏。

**FIRST VIEWPORT** 沿用左右双栏。左侧是原来的黑胶唱机和本局摘要，右侧按顺序提供模式、题库、时间和占满一行的开始按钮。手机压缩唱机，优先留出答题空间。开局时唱片随发声转动。

**FORM** 既有页面状态扩展，适用 Extend an existing surface 的本地扩展豁免。沿用 web/index.html 与 web/ui.css 的 #board 双栏及移动端紧凑唱机布局。未抽选新方案。

**FINISH** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
