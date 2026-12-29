# 题库与来源

| 文件 | 内容 | 用途 |
| --- | --- | --- |
| [tracks.json](tracks.json) | 官网 946 首，307 个发行条目，943 个不同标题 | 用字符串 cid 作为主键，保留前导零。歌曲页链接适合赛后查证 |
| [bgm.json](bgm.json) | PRTS 633 行游戏音乐，517 行带官网链接，指向 505 个不同曲目 | 记录战斗、剧情、主界面、首页场景、部分关卡代号及原文锚点。未关联的 116 行保留 |
| [ep.json](ep.json) | 174 条 EP，172 条规范化后唯一同名，2 条别名待复查 | MV 角色、组合与关联活动。有多人登场时问「其中一位」，不限定唯一主角 |
| [releases.json](releases.json) | OST、SP 专辑、动画原声的发行关联 | 发行所属活动和实际播放位置分开保存 |
| [extra.json](extra.json) | 273 条额外索引，含独立单曲、外服、合作、印象、纪念、动画主题歌等 | 不同目录可能收录同一首，不能加到 946 上 |
| [rogue.json](rogue.json) | 六个常驻主题的 78 条音乐记录，含跨主题复用 | 文件名、音乐事件、主题、决战关卡、结局及来源。未获证据的结局留空 |
| [pools.json](pools.json) | 399 首明确场景候选和 122 首单一 MV 角色候选，合并 518 首 | 保守筛选口径。和允许多人、别名、不同题型的综合题采用不同规则 |
| [questions.json](questions.json) | 437 首综合题，每题有分值和允许答案 | 206 首有活动及播放位置，168 首有 EP 角色或组合，57 首有集成战略主题，26 首有首页场景。类别可重叠 |
| [streams.json](streams.json) | PRTS 试听地址索引 | 只保存经分段检查的公开链接，不含音频文件 |
| [summary.json](summary.json) | 数量、抓取时间、来源、PRTS 修订号 | 每次更新时比对覆盖情况 |

## 可靠性与待核对项

- 两次读取[官网歌曲列表](https://monster-siren.hypergryph.com/api/songs)，再和[主页](https://monster-siren.hypergryph.com/)及[音乐页](https://monster-siren.hypergryph.com/music)内嵌播放列表逐项比较，结果一致。另用[发行列表](https://monster-siren.hypergryph.com/api/albums)关联专辑。133 首有标准 Instrumental 后缀，其中 129 首按同专辑同名配对。另外对四个异常拼写和两个非标准后缀保留配对建议，标为 check_instrumental_alias。
- 游戏音乐的链接按 ID 连接。478 行规范化标题相符，24 行标题差异、15 行版本差异。排除同 ID 多文件及重名后余 469 首，其中 399 首有明确类型的游戏内场景。曲名相符仍可能存在录音剪辑、变奏或循环差异。
- 综合题的 206 首活动曲中，68 首标为主界面，54 首标为 BOSS 战，84 首按关卡战斗处理。BOSS 来自 [PRTS 音乐鉴赏](https://prts.wiki/w/音乐鉴赏)标记，按文件名或唯一标题匹配。title_candidate 需要人工复查。缺少标记不能证明关卡内没有 BOSS。自动生成的活动题可能遇到复用、复刻或多阶段换曲，正式比赛应先复核，并在选项中区分一般战斗与特定战斗。
- [关卡核对](stage_checks.json)把 1,605 个不同的作战代号与[游戏数据仓库](https://github.com/Kengxxiao/ArknightsGameData/tree/master/zh_CN/gamedata)比较，1,579 个能在关卡表找到。仅对 GA-1、GA-8、4-10、7-18、SN-10、H6-4 六关进一步核对关卡配置、音乐事件和音频文件名，均相符。H6-4 会在战斗中换曲。GA-8 的 bossMark 为 false，但[该关敌方情报](https://prts.wiki/w/GA-8)列有安多恩。
- 结局题按决战关卡名称与各主题结局页关联，未从文件名数字推算。[水月与深蓝之树](https://prts.wiki/w/水月与深蓝之树#结局)的《大群之殇》用于前两个结局的决战，任答一个均计分。《Endospore》对应第四结局。现有 15 首有结局得分点，仅覆盖前四个常驻主题。新主题、待补的场景以及同名版本继续保留为线索。
- 判分采用 Unicode NFKC、忽略空白及大小写、精确匹配答案列表。未实现通用俗称、错字或语义识别。网页仅使用给出的选项。题库为候选数据，尚未逐首听审。
- [分段测试](range_checks.json)向五首曲目的官网详情接口请求当次播放信息，随后各读取第 65,536 至 66,559 字节。五首都响应 HTTP 206，四首 MP3、一首 WAV。音频响应允许跨域，详情接口对本地 Origin 未返回允许跨域的响应头。本地浏览器已验证单人播放。没有验证多人同步、并发、长期可用性或公开播放授权。详情接口属于站点实现，未发现对外服务承诺。未保存音频或临时媒体链接。

## 复现

在项目目录使用 Python 3.10 或更高版本，无第三方依赖。以下命令检查已生成的题库、答题选项与整局状态变化。

~~~powershell
python -m tools.verify
python -m tools.quiz
python -m unittest discover -s tests -v
~~~

需要联网更新时依次运行以下命令。第二步会读取体积较大的关卡表和音频配置。构建会核对 PRTS 试听地址，最后一步是可选的五首官方音频抽样。生成后请查看变更，确认统计数量，并将两个 PHP 文件和静态页面配套更新。

~~~powershell
python -m tools.collect --refresh
python -m tools.verify --fetch
python -m tools.quiz --fetch
python -m tools.build_static --refresh
python -m tools.verify --probe
~~~

已有本地缓存时，可依次使用 `python -m tools.collect --offline`、`python -m tools.verify --cached`、`python -m tools.quiz --cached`。缓存未纳入版本管理。PRTS 模板或官网字段变化时，应先核对数量和异常标记。
