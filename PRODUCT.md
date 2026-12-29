# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

喜欢明日方舟音乐的中文玩家。一个人练习听辨，也可以把同一份曲目范围分享给其他玩家。

## Product Purpose

听短片段，辨认歌名、角色、活动或集成战略中的使用场合。玩家可以只答自己有把握的内容，按每首歌能确认的信息逐项计分。

## Positioning

同一首歌可能横跨多个类别。保留分类重叠、逐项反馈和不固定满分，支持从完整信息库检索后填答。

## Operating Context

通过 GitHub Pages 进入单人网页，在开局前选模式、曲目范围和时长。电脑和手机都能使用。播放依赖在线音源，成绩和偏好存放在浏览器中。

## Capabilities and Constraints

- 猜歌名与填充信息答对加分，答错和留空为零。猜信息保留答错扣分和多分类附加分。
- 提供预制题库、自定义筛选、可重新导入的 JSON 和可读的 CSV 曲目表。
- 保留黑胶播放器、随机片段、首次播放后开始计时、主动提交和到时自动提交。
- 静态页面不包含音乐文件，使用独立 PHP 接口与 PRTS 备用试听。

## Brand Commitments

SirenGuesser，明日方舟单人猜歌。沿用现有中文术语与唱片主题。

## Evidence on Hand

题库和数据说明在 data/，网页源文件在 web/，发布目录为 docs/。

## Product Principles

- 先让玩家知道本局的规则和可抽曲目数。
- 允许反复修改答案，交卷前不提示正误。
- 分享的题库应可复用，不依赖接收者的本机状态。
