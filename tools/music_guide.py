"""Build a browsable listening guide entirely from checked-in metadata."""
import re
from itertools import groupby

from .collect import OUT
from .movements import ALTERNATES
from .verify import read


def text(value):
    if isinstance(value, list):
        value = "、".join(value)
    return re.sub(r"([\\|*_\[\]<>])", r"\\\1", str(value)) if value else "—"


def link(label, url):
    return f"[{text(label)}]({url.replace(' ', '%20')})" if url else text(label)


def row(*values):
    return "| " + " | ".join(values) + " |"


def table(*head):
    yield ""
    yield row(*head)
    yield row(*["---"] * len(head))


def event_guide(tracks):
    index = read("movements")
    by_event = {}
    for song in tracks.values():
        events = song["release_contexts"] + song["ep_events"] + song["game_events"]
        for event in dict.fromkeys(ALTERNATES.get(e, e) for e in events):
            by_event.setdefault(event, []).append(link(song["name"], song["url"]))
    yield "## 乐章与活动"
    yield ""
    yield (f"按{link('游戏曲谱', index['source'])}整理。曲目来自原声发行、EP 关联、活动主界面及可核对的战斗关卡。"
           "复用曲可出现在多个活动中。乐章旁的常用称呼供检索，剧情交点不计入本乐章。")
    for name, group in index["groups"].items():
        yield ""
        yield f"### {name}"
        if group["aliases"]:
            yield ""
            yield "也可搜「" + "」「".join(group["aliases"]) + "」。"
        yield from table("章节或活动", "关联曲目")
        for event in group["events"]:
            yield row(text(event), " · ".join(by_event.get(event, [])) or "待补")
    yield ""
    yield "## 危机合约"
    yield ""
    yield "合辑中的曲目按各期行动和作战分列，包含伴奏和相关 EP。"
    yield from table("行动或作战", "关联曲目")
    for event, items in by_event.items():
        if event.startswith("危机合约·"):
            yield row(text(event), " · ".join(items))
    yield ""


def guide():
    tracks = {s["cid"]: s for s in read("tracks")}
    albums = read("album_links")
    pages = read("sources")
    shows = read("concerts")
    stats = read("summary")["counts"]
    episodes = read("animation")
    singles = read("singles")
    eps = read("ep")
    yield "# 明日方舟音乐索引"
    yield ""
    yield "按作品、演出和角色查曲。曲名可跳转至塞壬唱片或对应资料页。MV、节目录播和单曲的播放条件由各平台决定。"
    yield ""
    yield ("[全专辑曲目表](albums.md) · [乐章与活动](#乐章与活动) · [危机合约](#危机合约) · "
           "[动画音乐](#动画音乐) · [音律联觉](#音律联觉) · "
           "[角色 EP](#角色-ep) · [单曲与纪念曲](#单曲与纪念曲) · [游戏内音乐线索](#游戏内音乐线索)")
    yield ""
    yield from event_guide(tracks)
    yield "## 动画音乐"
    yield ""
    yield "各期原声带按曲表顺序排列。主题歌和插曲另列演唱版本与适用集数。「相关原曲」链接到同一作品的其他录音。"
    for show, records in groupby(episodes, lambda x: x["show"]):
        entries = list(records)
        ost = sorted((s for s in tracks.values() if s.get("anime") == show and s["category"] == "动画原声"),
                     key=lambda s: s.get("track_no", 999))
        album = albums[ost[0]["albumCid"]]
        yield ""
        yield f"### {show}"
        yield ""
        yield " · ".join([link("分集资料", entries[0]["source"]), link("原声曲表", album["source"]),
                          link("网易云专辑", album.get("netease")), ost[0]["date"], f"{len(ost)} 首"])
        yield from table("用途", "曲名", "演唱或人声", "集数", "录音")
        for entry in entries:
            item = tracks.get(entry["cid"]) or tracks.get(entry.get("related_cid"))
            recording = link("塞壬" if entry["cid"] else "相关原曲", item["url"]) if item else "—"
            yield row(entry["use"], text(entry["title"]), text(entry.get("vocals")),
                      text(entry.get("episode")), recording)
        yield ""
        yield "**原声带曲目**"
        yield ""
        yield " · ".join(link(s["name"], s["url"]) for s in ost)
    yield ""
    yield "## 音律联觉"
    yield ""
    yield (f"六届演出及一次返场共 {stats['live_items']} 个音乐节目，"
           f"关联到 {stats['live_tracks']} 首库内曲目。现场串烧和改编链接到相关原曲。"
           "表中加粗的曲目收录于当届原声 EP，现场演唱者可能与录音版不同。")
    for show in reversed(shows):
        yield ""
        yield "### " + show["event"]
        yield ""
        about = [show["date"], link("节目资料", show["source"])]
        if show.get("recording"):
            about.append(link("官方录播", show["recording"]))
        if show["tentative"]:
            about.append("部分节目名待确认")
        yield " · ".join(about)
        yield from table("序号", "篇章", "节目", "现场演唱或演奏", "关联曲目")
        for item in show["songs"]:
            matched = [tracks[cid] for cid in item["cids"]]
            performers = [v for v in item.get("performers", []) if any(x in v for x in ("演唱", "演奏", "歌手", "乐队"))]
            links = []
            for song in matched:
                ref = link(song["name"], song["url"])
                links.append(f"**{ref}**" if song.get("concert") else ref)
            yield row(text(item["number"]), text(item["section"]), text(item["title"]),
                      text(performers), "、".join(links) or "—")
    yield ""
    yield "## 角色 EP"
    yield ""
    yield "按发布时间倒序列出 EP 目录。多人登场的 MV 采用资料页列出的角色和组合。没有指定 MV 角色的单曲只列发行关联。"
    for year, records in groupby(sorted(eps, key=lambda e: e["date"], reverse=True), lambda e: e["date"][:4]):
        yield ""
        yield "### " + year
        yield from table("日期", "曲目", "MV 角色或组合", "活动或场合", "署名", "查证")
        for e in records:
            name = link(e["title"], tracks[e["cid"]]["url"] if e.get("cid") else None)
            cast = text(e["mv_cast"]) + ("等" if e["open_list"] else "")
            yield row(e["date"][5:], name, cast, text(e["events"] or e["occasion"]),
                      text(e["credits"] or e.get("composers")),
                      " · ".join([link("MV", e.get("video")), link("制作", pages[e["page"]])]))
    yield ""
    yield "## 单曲与纪念曲"
    yield ""
    yield "按[发行目录](https://prts.wiki/w/衍生作品/音乐#单曲)整理。部分链接指向首次公布歌曲的节目。"
    for category, records in groupby(singles, lambda s: s["category"]):
        yield ""
        yield "### " + category
        yield from table("日期", "曲目", "艺术家或角色", "关联", "视频")
        for item in records:
            videos = " · ".join(link(f"视频 {i}", url) for i, url in enumerate(item.get("videos", []), 1))
            yield row(text(item["date"]), link(item["title"], item.get("source")), text(item["artist"]),
                      text(item.get("event")), videos or "—")
    yield ""
    yield "## 游戏内音乐线索"
    yield ""
    yield "下列记录在 PRTS 游戏内音乐表中有标题，缺少直接对应的塞壬 ID。点曲名可查游戏内版本。仅有同名线索的记录保留待核。"
    yield from table("曲名", "游戏文件标识", "用途", "场景或关卡")
    for r in read("bgm"):
        if not r["cid"] and r["title"]:
            yield row(link(r["title"], r["source"]), text(r["file"]), text(r["uses"]),
                      text([v.replace("危机合约/", "危机合约·") for v in r["menu_refs"]]
                           + r["home_scenes"] + r["is_battles"] + r["stages"]))
    yield ""
    yield ("[来源和整理方法](README.md) · [PRTS 各页贡献者](sources.json) · "
           "[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。"
           "游戏、录音及相关素材的权利归各权利人。")


def album_guide():
    """Show MSR album order, not the top-level playlist's newest-first order."""
    albums, checks = read("album_links"), read("album_checks")
    tracks = {s["cid"]: s for s in read("tracks")}
    if set(checks["orders"]) != set(albums) or checks["differences"]:
        raise ValueError("Review the MSR album differences before rebuilding the index")
    groups = []
    for aid, info in albums.items():
        ids = checks["orders"][aid]
        if sorted(ids) != sorted(info["cids"]):
            raise ValueError(f"Stale album check for {aid}")
        groups.append((tracks[ids[0]]["date"], info, [tracks[c] for c in ids]))
    yield "# 塞壬唱片专辑与曲序"
    yield ""
    yield (f"共 {len(groups)} 张专辑及单曲，{len(tracks)} 个曲目 ID。按目录发行日期倒序排列，"
           "每张专辑内按塞壬详情页的顺序列曲。标题统一保留塞壬拼写，含伴奏和重名曲。")
    yield ""
    yield ("[按演出、动画与 EP 浏览](music-guide.md) · [数据口径](README.md) · "
           "[塞壬专辑列表](https://monster-siren.hypergryph.com/api/albums)")
    yield ""
    yield "网易云链接来自发行资料，尚未全部核实。仅找到单曲页时标为「单曲」，跨专辑冲突的链接暂不列出。"
    for year, group in groupby(sorted(groups, key=lambda g: g[0], reverse=True), lambda g: g[0][:4]):
        yield ""
        yield "## " + year
        yield from table("日期", "发行与资料", "类型", "网易云", "塞壬曲序")
        for date, info, ordered in group:
            refs = " · ".join(link(s["name"], s["url"]) for s in ordered)
            record = link("专辑", info["netease"]) if info.get("netease") else (
                link("单曲", info["netease_song"]) if info.get("netease_song") else "待核")
            yield row(date[5:], link(info["name"].strip(), info["source"]),
                      text(ordered[0]["category"]), record, refs)
    yield ""
    yield "[PRTS 各页贡献者](sources.json) · [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。"


if __name__ == "__main__":
    for filename, lines in (("music-guide.md", guide()), ("albums.md", album_guide())):
        (OUT / filename).write_text("\n".join(lines) + "\n", "utf-8", newline="\n")
