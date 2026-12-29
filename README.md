# SirenGuesser · 明日方舟单人猜歌

听随机片段，猜歌名、分类和出处。默认每局 10 首，每题 60 秒，时间从首次实际播放开始计算。浏览器负责出题、交卷和计分，PHP 只负责获取塞壬唱片当次播放地址。

现有 946 首歌名题和 437 首综合题，其中 168 首有角色 EP 信息。题库随页面发布，答案和成绩可在浏览器中查看或修改，适合单人自测。

## 仓库目录

| 路径 | 用途 |
| --- | --- |
| [docs/](docs/) | GitHub Pages 成品。只有这个目录用于发布静态站 |
| [web/](web/) | HTML 模板、样式、游戏逻辑和字体许可 |
| [php/](php/) | 独立服务器的解析入口和生成的曲目白名单 |
| [data/](data/README.md) | 题库、来源、核对结果和更新步骤 |
| [tools/](tools/) | 数据采集、校验、计分参考实现和构建脚本 |
| [tests/](tests/) | 本地回归测试与可选的联网测试 |

## 发布

1. **先检查 PHP 主机。** 使用 HTTPS、PHP 8.1 或以上和 cURL。检查 Web 服务器限流、错误显示与文件权限，详见 [安全审查及部署要求](SECURITY.md)。只把 `php/song.php` 与 `php/ids.php` 部署到同一接口目录。旧版升级时先替换 `song.php` 再替换 `ids.php`，或原子切换两份文件。
2. **配置音源。** [docs/config.js](docs/config.js) 中的 `window.SIREN_RESOLVER` 是公开地址，不应包含密钥。自行搭站时请改用自己管理的解析服务，或留空只用 PRTS。修改配置无需重建 HTML。
3. **发布静态站。** 将仓库推送到 GitHub，在 Settings → Pages 选择 **Deploy from a branch**，选择实际分支和 **/docs**。不要把仓库根目录或 PHP 源码作为静态站点发布。[GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

浏览器通过音频标签访问 `song.php?cid=048713`，跟随 302 跳转到塞壬 CDN。临时地址会过期，仓库不保存这些地址或录音。独立 EP 常常没有游戏内试听版本。主音源不可用时，331 首有 PRTS 备用链接，其中 186 首可出综合题。游戏内版本和正式发行版可能有差异。开始播放前加载失败可以免费换曲。

## 构建与验证

从仓库根目录运行。离线构建只需要 Python 3.10 或以上。测试另用 Node.js 18 或以上和 PHP CLI。无需安装第三方包。

~~~sh
python -m tools.build_static
python -m tools.verify
python -m tools.quiz
python -m unittest discover -s tests -v
node tests/test_static.js
php tests/test_security.php
~~~

构建写入 `docs/index.html` 和 `php/ids.php`，不会修改 `docs/config.js`。请勿手改生成文件。题库更新、来源和统计口径见 [数据说明](data/README.md)。

可选的 `python tests/test_resolver.py` 会临时在本机回环地址启动 PHP，需要 cURL 扩展和网络。它会检查状态码和两首歌曲的单字节响应，测试后自动关闭服务。使用 `--endpoint` 指定由自己管理的 HTTPS 接口时，仅检查两首合法曲目的播放流程。

## 怎么玩

- 默认每局 10 首，每首随机截取 15 秒播放。设置可选 5、10、20 首及 10、15、30 秒片段。整局避开重复曲目和已配对的伴奏。
- 点击黑胶唱片或播放键开始。首次实际播放时开始 **60 秒**倒计时，缓冲前不扣时间。暂停、重听不重置倒计时。可在交卷前反复调整选项，点击提交答案或等到时间结束。刷新同一标签页会尝试恢复对局。关闭标签页后不保证保留未完成的对局。
- 点击歌名或用 A 至 D 选择。勾选曲目分类会展开相应的出处问题，再次点选可取消。为了避免通过点选判断正误，每个分类都有备选项。误选分类只扣该分类的分，下属问题不计分。
- 歌名及每项出处 **答对 +10，答错 −5，留空 0**。第一个正确分类 +10，此后每个正确分类 +5，每个错误分类 −5。总分可为负。分类按有效答案集合计算，同一标签不重复加分。
- 综合模式覆盖 437 首，另有 946 首全曲库的只猜歌名模式。综合题每首上限不同。战绩保存在当前浏览器，最多 30 局，可在结算页查看每题判分。
- 视觉中的唱片和波形为本地绘制，波形用来显示片段进度，不代表实际频谱。音乐与游戏素材的权利归各权利人。

## 计分示例

| 曲目 | 可以得到分数的答案 | 示例得分 |
| --- | --- | --- |
| [殉道之人](https://monster-siren.hypergryph.com/music/125083) | 歌名、活动曲、吾导先路、BOSS 战 | 歌名留空，另外三项答对，30 / 40 |
| [Boiling Blood](https://monster-siren.hypergryph.com/music/306858) | 歌名、角色 EP、煌、局部坏死 | 全对，40 / 40 |
| [Endospore](https://monster-siren.hypergryph.com/music/048713) | 歌名、角色 EP、集成战略、水月、水月与深蓝之树、决战、第四结局 | 答对歌名、双分类、角色和结局，45 / 65 |

这三题共 115 / 145 分。[逐项得分](data/score_example.json)由 [quiz.py](tools/quiz.py) 的测试生成。日期为 2026 年 12 月 28 日的题库快照保留在 data 目录。

## 来源与使用

感谢 [PRTS 游戏内音乐一览](https://prts.wiki/w/音乐鉴赏/游戏内音乐一览)、[衍生作品／音乐](https://prts.wiki/w/衍生作品/音乐)、[独立单曲](https://prts.wiki/w/音乐鉴赏/独立单曲)、音乐鉴赏及各集成战略主题页的贡献者。以上社区资料经提取、分类和关联，适用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，另有声明的内容除外。修订链接见统计和集成战略文件。原始游戏内容、曲目和录音的权利由各权利人保留。PRTS 页脚明确区分游戏音频与社区内容。公开比赛前需单独确认音频片段的使用范围及所用服务的许可。
