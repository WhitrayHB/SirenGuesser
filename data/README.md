# 题库与来源

[乐章与活动](music-guide.md#乐章与活动) · [危机合约](music-guide.md#危机合约) · [动画配乐与分集](music-guide.md#动画音乐) · [音律联觉节目单](music-guide.md#音律联觉) · [角色 EP](music-guide.md#角色-ep) · [塞壬专辑曲序与网易云链接](albums.md)

| 文件 | 内容 | 用途 |
| --- | --- | --- |
| [tracks.json](tracks.json) | 官网 946 首，307 个发行条目，943 个不同标题 | 用字符串 cid 作为主键，保留前导零。歌曲页链接适合赛后查证 |
| [bgm.json](bgm.json) | PRTS 633 行游戏音乐，517 行带官网链接，指向 505 个不同曲目 | 记录战斗、剧情、主界面、首页场景、部分关卡代号及原文锚点。未关联的 116 行保留 |
| [ep.json](ep.json) | 174 条 EP，含发布日、MV 链接、异名、创作人员与部分合辑信息 | 172 条规范化后唯一同名，另核对 ManiFesto: 和 碧い瞳の中に 两个别名。MV 名单有「等」的仅接受列明的角色或组合 |
| [album_links.json](album_links.json) | 307 个塞壬专辑 ID 及所含歌曲、跨平台链接 | 网易云链接来自对应发行页，300 个专辑链接无冲突，5 条仅列单曲页。Tipsy 和 LITHOS 的链接冲突，单列 review_netease |
| [album_checks.json](album_checks.json) | 塞壬 307 个发行条目的官方曲序和差异记录 | 逐张比对专辑名称、曲目 ID 和标题，当前无差异 |
| [movements.json](movements.json) | 14 个乐章，含 18 个主线章节和 70 个活动 | 保存曲谱归属、剧情交点、检索别称及版本链接 |
| [animation.json](animation.json) | 五部动画的 23 条片头、片尾及插曲资料 | 记录演唱版本和可核实的集数。related_cid 仅指相关录音 |
| [concerts.json](concerts.json) | 六届音律联觉及一次返场共 187 个节目 | 含节目篇章、演出人员、录播和 151 首相关原曲的 ID |
| [singles.json](singles.json) | 70 条单曲、外服曲、合作及纪念曲资料 | 整理发行日期、艺术家和视频链接，不一定有塞壬 ID |
| [credit_notes.json](credit_notes.json) | 早期原声及音律联觉补充的 44 条署名 | 每张均附 [Terra Wiki](https://arknights.wiki.gg/wiki/Arknights_Terra_Wiki:Copyrights) 修订链接，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 标注来源 |
| [sources.json](sources.json) | 逐条 PRTS 原始修订链接 | 通过 page 查阅专辑、EP、外服曲和音律联觉的依据。贡献者和许可同 summary.json |
| [releases.json](releases.json) | OST、SP 专辑、动画原声的发行关联 | 发行所属活动和实际播放位置分开保存 |
| [extra.json](extra.json) | 273 条额外索引，含独立单曲、外服、合作、印象、纪念、动画主题歌等 | 不同目录可能收录同一首，不能加到 946 上 |
| [rogue.json](rogue.json) | 六个常驻主题的 78 条音乐记录，含跨主题复用 | 文件名、音乐事件、主题、决战关卡、结局及来源。未获证据的结局留空 |
| [pools.json](pools.json) | 399 首明确场景候选和 122 首单一 MV 角色候选，合并 518 首 | 保守筛选口径。和允许多人、别名、不同题型的综合题采用不同规则 |
| [questions.json](questions.json) | 945 首综合题，每题有分值和允许答案 | 活动曲 233、角色 EP 287、集成战略 58、首页音乐 26、动画音乐 83、音律联觉 29、其他游戏原声 244、特别发行 7。类别可重叠 |
| [streams.json](streams.json) | PRTS 试听地址索引 | 只保存经分段检查的公开链接，不含音频文件 |
| [summary.json](summary.json) | 数量、抓取时间、来源、PRTS 修订号 | 每次更新时比对覆盖情况 |

## 如何查曲

- 以六位 cid 区分目录条目。date 是目录标注的 EP 发布日或原声带发行日。credits 汇总艺术家与创作署名，composers 只记明确的作曲人。每首均有来源和日期，938 首有补充署名，669 首有作曲信息，940 首有曲表时长。EP 另列已识别的作词和演唱，伴奏通过 ep_origin 追溯原曲 MV。
- 524 条录音可按[游戏曲谱](https://prts.wiki/index.php?oldid=460154)查找。搜「岁」或「岁家」能找到「岁岁今朝」下九个活动的曲目，选乐章能精确限定范围。「七丘的新芽」对应《叙拉古人》《揭幕者们》《十字路口》。别称仅供搜索。剧情交点单列在 crossings，前置剧情不自动归入关联乐章。
- release_contexts 表示发行关联，ep_events 表示原版 EP 关联，game_events 记录可核对的主界面与战斗关卡。用[剧情表](https://github.com/Kengxxiao/ArknightsGameData/blob/master/zh_CN/gamedata/excel/story_review_table.json)和[关卡表](https://github.com/Kengxxiao/ArknightsGameData/blob/master/zh_CN/gamedata/excel/stage_table.json)核对活动编号、关卡代号及全名。两处 SV-1 分属《乌萨斯的孩子们》和《覆潮之下》。AF-1 所用的《短兵相接》也能从《洪炉示岁》查到。复用曲的其他关卡不会自动成为计分答案。
- 危机合约的 18 期行动或作战关联 46 条录音，活动名统一为「危机合约·黄铁行动」等。两张早期合辑按单曲拆分到具体行动。原始专辑名和资料页链接保留官方写法，联动《源石尘行动》《水晶箭行动》保留原名。
- 动画题覆盖《黎明前奏》《冬隐归路》《焰烬曙明》《鲤氏侦探事务所》《小刻的画图写话》共 78 条原声及 5 条单独发行的片头、片尾录音。按实际发行版分开《Fleeting Wish》的两种演唱。《Alive》等没有对应塞壬录音的作品保留在 extra.json，避免将角色 EP《ALIVE》误算为片头曲。
- 音律联觉按 2021 至 2026 年六张原声 EP 出题。例如[昔时我见](https://monster-siren.hypergryph.com/music/048759)收录《布道人》《戏中身》《ASTRIVAGANT》《HUA YU》。concert_source 指向当届节目单。仅有游戏 OST 归属、缺少更具体题目的曲目只问原声带。同专辑《意难平》的两个 ID 指向同一媒体文件，抽题时按同一录音去重。只有 880398 能关联游戏文件，232226 只参与猜歌名。
- 网易云链接按 PRTS 发行信息中的公开链接整理，多版本要求同一条发行信息明确列出塞壬曲目链接。尚未逐张向网易云核验，不能据此推断网易云可播放性。题库不保存音频、歌词或临时媒体地址。

## 可靠性与待核对项

- 两次读取[官网歌曲列表](https://monster-siren.hypergryph.com/api/songs)，再和[主页](https://monster-siren.hypergryph.com/)及[音乐页](https://monster-siren.hypergryph.com/music)内嵌播放列表逐项比较，结果一致。另用[发行列表](https://monster-siren.hypergryph.com/api/albums)关联专辑。133 首有标准 Instrumental 后缀，其中 129 首按同专辑同名配对。另外对四个异常拼写和两个非标准后缀保留配对建议，标为 check_instrumental_alias。
- 游戏音乐的链接按 ID 连接。478 行规范化标题相符，24 行标题差异、15 行版本差异。排除同 ID 多文件及重名后余 469 首，其中 399 首有明确类型的游戏内场景。曲名相符仍可能存在录音剪辑、变奏或循环差异。
- 综合题的 233 首活动曲中，85 首标为主界面，59 首标为 BOSS 战，89 首按关卡战斗处理。BOSS 来自 [PRTS 音乐鉴赏](https://prts.wiki/w/音乐鉴赏)标记，按文件名或唯一标题匹配。title_candidate 需要人工复查。缺少标记不能证明关卡内没有 BOSS。自动生成的活动题可能遇到复用、复刻或多阶段换曲，正式比赛应先复核，并在选项中区分一般战斗与特定战斗。
- [关卡核对](stage_checks.json)把 1,605 个不同的作战代号与[游戏数据仓库](https://github.com/Kengxxiao/ArknightsGameData/tree/master/zh_CN/gamedata)比较，1,579 个能在关卡表找到。仅对 GA-1、GA-8、4-10、7-18、SN-10、H6-4 六关进一步核对关卡配置、音乐事件和音频文件名，均相符。H6-4 会在战斗中换曲。GA-8 的 bossMark 为 false，但[该关敌方情报](https://prts.wiki/w/GA-8)列有安多恩。
- 结局题按决战关卡名称与各主题结局页关联，未从文件名数字推算。[水月与深蓝之树](https://prts.wiki/w/水月与深蓝之树#结局)的《大群之殇》用于前两个结局的决战，任答一个均计分。《Endospore》对应第四结局。现有 15 首有结局得分点，仅覆盖前四个常驻主题。新主题、待补的场景以及同名版本继续保留为线索。
- 判分采用 Unicode NFKC、忽略空白及大小写、精确匹配答案列表。未实现通用俗称、错字或语义识别。网页仅使用给出的选项。题库为候选数据，尚未逐首听审。
- [分段测试](range_checks.json)向五首曲目的官网详情接口请求当次播放信息，随后各读取第 65,536 至 66,559 字节。五首都响应 HTTP 206，四首 MP3、一首 WAV。音频响应允许跨域，详情接口对本地 Origin 未返回允许跨域的响应头。本地浏览器已验证单人播放。没有验证多人同步、并发、长期可用性或公开播放授权。详情接口属于站点实现，未发现对外服务承诺。未保存音频或临时媒体链接。

## 复现

在项目目录使用 Python 3.10 或更高版本，无第三方依赖。以下命令检查已生成的题库、答题选项与整局状态变化。

~~~powershell
python -m tools.verify
python -m tools.quiz
python -m tools.check_albums
python -m tools.music_guide
python -m unittest discover -s tests -v
~~~

需要联网更新时依次运行以下命令。采集会读取游戏关卡和剧情表。专辑核验逐张请求塞壬详情，中断后改用 --fetch 可续跑。--names 仅比对重名条目的媒体文件标识。最后一步是可选的五首官方音频抽样。生成后请查看变更，确认统计数量，并将两个 PHP 文件和静态页面配套更新。

~~~powershell
python -m tools.collect --refresh
python -m tools.check_albums --refresh --names
python -m tools.music_guide
python -m tools.verify --fetch
python -m tools.quiz --fetch
python -m tools.build_static --refresh
python -m tools.verify --probe
~~~

已有本地缓存时，可依次使用 `python -m tools.collect --offline`、`python -m tools.verify --cached`、`python -m tools.quiz --cached`、`python -m tools.music_guide`。旧缓存首次升级可先用 `python -m tools.music_sources --fetch` 补充作品页，再用 `python -m tools.collect` 补齐曲谱和游戏数据表。缓存未纳入版本管理。PRTS 模板或官网字段变化时，应先核对数量和异常标记。
