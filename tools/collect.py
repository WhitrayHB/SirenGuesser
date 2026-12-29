"""Read public metadata only. Python 3.10+, no external dependencies."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import html
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from .music_sources import PATH, page_name

ROOT = Path(__file__).resolve().parents[1]
CACHE, OUT = ROOT / ".cache", ROOT / "data"
MSR = "https://monster-siren.hypergryph.com"
GAME = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/master/zh_CN/gamedata/"
# Keep the MSR spelling. Each pairing is checked against its album in metadata.enrich.
PAIR_HINTS = {
    "779457": "697684", "514532": "125061", "880336": "306818", "232282": "461171",
    "779487": "048794", "232203": "048746",
}
PAGES = {"prts2": "音乐鉴赏/游戏内音乐一览", "prts-ep": "衍生作品/音乐", "ep": "音乐鉴赏/独立单曲",
         "prts-movements": "关卡一览/曲谱"}
URLS = {"msr": MSR + "/api/songs", "albums": MSR + "/api/albums"}
URLS.update(stage=GAME + "excel/stage_table.json", story_review_table=GAME + "excel/story_review_table.json")
URLS["prts-html"] = "https://prts.wiki/w/" + quote("音乐鉴赏")
for key, page in PAGES.items():
    URLS[key] = "https://prts.wiki/api.php?" + urlencode(dict(
        action="parse", page=page, prop="wikitext|revid", format="json", formatversion=2))


def load(key, refresh, offline):
    path = CACHE / key
    if refresh or not path.exists():
        if offline:
            raise FileNotFoundError(path)
        req = Request(URLS[key], headers={"User-Agent": "SirenGuesser/0.1 (metadata study)"})
        with urlopen(req, timeout=45) as response:
            content = response.read()
        doc = {} if key == "prts-html" else json.loads(content)
        if "error" in doc or doc.get("code", 0) != 0:
            raise ValueError(f"Invalid response for {key}")
        CACHE.mkdir(exist_ok=True)
        path.write_bytes(content)
    return path.read_text("utf-8") if key == "prts-html" else json.loads(path.read_bytes())


def norm(label):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", label)).casefold()


def plain(text):
    text = re.sub(r"<ref\b[^>]*>.*?</ref>|<ref\b[^>]*/>", "", text, flags=re.S)
    text = re.sub(r"\[\[([^\]]+)\]\]", lambda m: m[1].split("|")[-1], text)
    text = re.sub(r"<br\s*/?>", " ", text)
    return " ".join(html.unescape(re.sub(r"<[^>]+>|''", "", text)).split())


def links(text):
    return [plain(link.split("|")[-1]) for link in re.findall(r"\[\[([^\]]+)\]\]", text)]


def first_label(text):
    return (links(text) or [plain(re.split(r"<br", text)[0])])[0]


def table_lines(text):
    for line in text.splitlines():
        if line.startswith("| ") and "||" in line:
            yield [col.strip() for col in line[2:].split("||")]


def index_names(items):
    index = defaultdict(list)
    for cid, title in items.items():
        index[norm(title)].append(cid)
    return index


def unique(index, title):
    ids = index.get(norm(title), [])
    return ids[0] if len(ids) == 1 else None


def mark_boss(html_page, bgms):
    files, titles = set(), set()
    for row in html_page.split("<tr>"):
        if "<b>BOSS</b>" not in row:
            continue
        path = re.search(r'<source src="[^"]*/m_([\w]+?)_(?:combine|loop|intro)\.', row)
        title = re.search(r'<td class="nomobile"[^>]*>(.*?)</td>', row, re.S)
        if path:
            files.add(path[1].casefold())
        if title:
            titles.add(norm(plain(title[1]).removeprefix("BOSS")))
    if not titles:
        raise ValueError("Check the PRTS BOSS label markup")
    frequency = Counter(norm(r["title"]) for r in bgms)
    for r in bgms:
        title = norm(r["title"])
        r["boss_tag_match"] = None
        if files.intersection(r["file"].casefold().split()):
            r["boss_tag_match"] = "file"
        elif title in titles and frequency[title] == 1:
            r["boss_tag_match"] = "title_candidate"


def bgm_rows(text, songs, by_name, page_id, stage_index=None):
    # Only read named fields of the Music List template. Keep stage mentions
    # as evidence, not an assertion that the entire stage plays a single track.
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S).split("\n|}")[0]
    blocks = re.split(r"(?m)^\{\{音乐一览\|", text)[1:]
    if not blocks or len(blocks) != text.count("{{音乐一览|"):
        raise ValueError("Check the PRTS music table format")
    for i, block in enumerate(blocks):
        block = re.split(r"(?m)^\|-", block, maxsplit=1)[0].strip().removesuffix("}}")
        fields = dict(re.findall(r"(?ms)^\|(\w+)=(.*?)(?=^\||\Z)", block))
        title, _, version = fields["title"].strip().partition("|ver=")
        title = plain(title)
        file = plain(fields.get("id", block.split("|")[0]).strip())
        cids = list(dict.fromkeys(re.findall(r"monster-siren\.hypergryph\.com/music/(\d+)", block)))
        cid = cids[0] if len(cids) == 1 else None
        if len(cids) > 1:
            raise ValueError(f"Multiple links for {file}, check manually")
        status = "unlinked"
        if cid:
            if cid not in songs:
                status = "unknown_cid"
            elif version.strip():
                status = "version_review"
            elif norm(title) != norm(songs[cid]["name"]):
                status = "title_review"
            else:
                status = "consistent"
        battle, story, other = (fields.get(k, "").strip() for k in ("bat", "avg", "oth"))
        uses = []
        if battle:
            uses.append("战斗")
        if story:
            uses.append("剧情")
        for word, label in (("首页场景", "首页场景"), ("主界面", "主界面"), ("地图界面", "地图"),
                            ("登录界面", "登录"), ("战斗结算", "结算"), ("基建BGM", "基建"),
                            ("采购中心", "采购中心"), ("宣传PV", "宣传片")):
            if word in other:
                uses.append(label)
        if other and set(uses) <= {"战斗", "剧情"}:
            uses.append("其他")
        stages = list(dict.fromkeys(re.findall(
            r"\[\[([A-Z0-9]+(?:-[A-Z0-9]+)*-[A-Z]*\d+)(?=[ _|\]])", battle)))
        stage_events = {}
        if stage_index:
            for target in re.findall(r"\[\[([^|\]]+)", battle):
                key = target.replace("_", " ").strip()
                if key in stage_index:
                    stage_events[key.split()[0]] = stage_index[key]
        homes = re.findall(r"首页场景\]\]“([^”]+)”", other)
        menus = [name for part in re.split(r"<br\s*/?>", other) if "主界面" in part
                 for name in re.findall(r"\[\[([^|\]]+)(?:\|.*?)?\]\]", part.split("主界面")[0])]
        yield dict(row=i, file=file, title=title, version=version.strip(), cid=cid,
                   match=status, name_candidate=unique(by_name, title) if not cid else None,
                   uses=uses, stages=stages, stage_events=stage_events, home_scenes=homes, menu_refs=menus,
                   is_battles=list(dict.fromkeys(re.findall(r"ISW-DF[ _]([^|\]]+)", battle))),
                   battle_has_conditions=bool(re.search(r"[（(]|<del>", battle)),
                   story_refs=len(links(story)), source=f"https://prts.wiki/id/{page_id}#{file}")


def iso_date(value, year=""):
    match = re.search(r"(\d{4})年\s*(\d+)月\s*(\d+)日", year + value)
    return datetime(*map(int, match.groups())).date().isoformat() if match else None


def credits(value):
    names = re.split(r"<br\s*/?>|/|、", value)
    return list(dict.fromkeys(plain(n).removeprefix("feat. ") for n in names
                              if plain(n) not in ("", "-", "—", "塞壬唱片-MSR")))


def ep_rows(text, by_name):
    for year, body in re.findall(r"(?ms)^=== (\d{4}) ===(.*?)(?=^=== |\Z)", text):
        yield from ep_year(body, year, by_name)


def ep_year(text, year, by_name):
    for title, artist, cast, occasion, date, albums in table_lines(text):
        name = first_label(title)
        cid = unique(by_name, name)
        aliases = {"ManiFesto:": "ManiFesto", "碧い瞳の中に": "in your blue eyes"}
        alias = name in aliases and not cid
        if alias:
            cid = unique(by_name, aliases[name])
        names = re.split(r"[、，]", plain(re.sub(r"<br\s*/?>", "、", cast)))
        roles = [n.strip().removesuffix(" 等") for n in names if n.strip() not in ("", "-")]
        group = ":分类:" in cast or cast == "Alive Until Sunset"
        subtitles = [plain(s) for s in re.split(r"<br\s*/?>", title)[1:] if "]]" not in s and plain(s)]
        yield dict(title=name, cid=cid, mv_cast=roles, group=group, open_list="等" in cast,
                   page=page_name(title), date=iso_date(date, year+"年"), credits=credits(artist),
                   subtitles=subtitles, compilations=links(albums),
                   events=links(occasion), occasion=occasion if occasion.startswith("【") else "",
                   match="unlinked" if not cid else "alias_review" if alias else "unique_title")


def albums_info(text, albums):
    album_names = index_names(albums)
    # Names on the wiki may have a suffix or series prefix omitted by MSR.
    aliases = {
        "月行水上OST": "月行水上", "时间啊，向前！OST": "时间啊，向前！",
        "危机合约涤墨作战OST": "涤墨作战OST", "卫戍协议：盟约OST": "卫戍协议盟约OST",
        "视相博物馆：演化OST": "视相博物馆：演化",
        "音律联觉-灯下定影原声EP": "2022明日方舟音律联觉-灯下定影原声EP",
        "出苍白海OST": "A Toda Vela", "危机合约松烟行动OST": "Operation Pine Soot",
        "狂弹要塞！罗德大兵集结": "8-bit弹雨与断罪之拳",
        "最后的全能系美少女！ 主播U的每日泰拉分享 (真没跑路)": "冉冉升起，直播新星",
    }
    ost = text.split("== OST ==")[1].split("== 单曲 ==")[0]
    sp = text.split("=== SP专辑 ===")[1].split("=== 黑胶唱片 ===")[0]
    for part, category in ((ost, "游戏原声"), (sp, "SP专辑")):
        for title, second, last in table_lines(part):
            name = first_label(title)
            aid = unique(album_names, aliases.get(name, name))
            yield dict(title=name, albumCid=aid, category=category, events=links(last),
                       date=iso_date(second) or iso_date(last), page=page_name(title),
                       match="unlinked" if not aid else "alias" if name in aliases else "unique_title")
    dates = {first_label(title): iso_date(date) for title, date, *_ in
             table_lines(text.split("=== 原声带 ===")[1])}
    for aid, name in albums.items():
        if name in {"明日方舟：黎明前奏OST", "冬隐归路OST", "焰烬曙明OST", "鲤氏侦探事务所OST", "小刻的画图写话OST"}:
            page = "明日方舟：" + name if name in {"冬隐归路OST", "焰烬曙明OST"} else name
            yield dict(title=name, albumCid=aid, category="动画原声", events=[name[:-3]],
                       date=dates[page], page=page, match="reviewed_album")


def singles(text, extra, by_name):
    """Catalog additional leads, retaining distinct contexts even for matching titles."""
    def row(title, category, **other):
        return dict(title=title, category=category, name_candidate=unique(by_name, title), **other)

    domestic, abroad = extra.split("== 外服单曲 ==")
    for title in re.findall(r"(?m)^\|标题\d+=(.+)", domestic):
        yield row(plain(title), "独立单曲")
    for title in re.findall(r'<div class="nodesktop">(.+?)</div>', abroad):
        yield row(plain(title), "外服单曲")
    part = text.split("== 单曲 ==")[1].split("== 专辑 ==")[0]
    category = "单曲"
    for line in part.splitlines():
        if line.startswith("=== "):
            category = line.strip("= ")
        if line.startswith("! 季节"):
            category = "季节单曲"
        for cols in table_lines(line):
            if category == "纪念曲":
                if len(cols) == 5:
                    event = plain(re.sub(r'^rowspan="\d+" \| ', '', cols.pop(0)))
                yield row(first_label(cols[0]), category, event=event, date=iso_date(cols[2]),
                          artist=plain(cols[1]), role_refs=re.findall(r"\[\[([^|\]]+)", cols[1]))
            elif category == "季节单曲":
                yield row(first_label(cols[1]), category, artist="梁邦彦", event=cols[0][0],
                          date=iso_date(cols[2]), page=page_name(cols[1]))
            else:
                yield row(first_label(cols[0]), category, artist=plain(cols[1]),
                          date=iso_date(cols[3 if category == "单曲" else 2]), page=page_name(cols[0]),
                          event=plain(cols[3]) if category == "合作曲" else None)
    # Animation title themes have many releases per song. Retain a single
    # reference per show, theme and name, without merging e.g. Alive and ALIVE.
    seen = set()
    for line in text.split("=== 主题歌 ===")[1].split("=== 原声带 ===")[0].splitlines():
        if line.startswith("'''[["):
            show = first_label(line)
        if line.startswith("!") and re.search(r"\| (OP|ED|IN)\s*$", line):
            use = line.split("|")[-1].strip()
        if line.startswith("| [[") and "||" in line:
            title = first_label(line.split("||")[0])
            if (show, use, title) not in seen:
                seen.add((show, use, title))
                yield dict(title=title, category="动画主题歌", show=show, use=use, name_candidate=None,
                           artist=plain(re.sub(r'^rowspan="\d+" \| ', '', line.split("||")[1].strip())),
                           date=iso_date(line.split("||")[-1]), page=page_name(line))


def build(inputs):
    songs = {s["cid"]: s for s in inputs["msr"]["data"]["list"]}
    albums = {a["cid"]: a["name"] for a in inputs["albums"]["data"]}
    if not songs or len(songs) != len(inputs["msr"]["data"]["list"]):
        raise ValueError("Empty MSR playlist or repeated song IDs")
    by_name = index_names({k: v["name"] for k, v in songs.items()})
    pages = {k: inputs[k]["parse"] for k in PAGES}
    music = re.sub(r"<!--.*?-->", "", pages["prts-ep"]["wikitext"], flags=re.S)
    extra = re.sub(r"<!--.*?-->", "", pages["ep"]["wikitext"], flags=re.S)
    from .movements import label_contracts, movement_index, stage_events, tag_movements
    story = inputs["story_review_table"]
    movements = movement_index(pages["prts-movements"], story)
    stage_index = stage_events(inputs["stage"]["stages"], story, movements)
    bgms = list(bgm_rows(pages["prts2"]["wikitext"], songs, by_name, pages["prts2"]["pageid"], stage_index))
    mark_boss(inputs["prts-html"], bgms)
    eps = list(ep_rows(music.split("== OST ==")[0], by_name))
    releases = list(albums_info(music, albums))
    label_contracts(releases, eps, bgms)
    extras = list(singles(music, extra, by_name))
    if not all((bgms, eps, releases, extras)):
        raise ValueError("Missing PRTS source, check table markup")
    by_album = {a["albumCid"]: a for a in releases if a["albumCid"]}
    ep_index = {e["cid"]: e for e in eps if e["cid"]}
    refs = defaultdict(list)
    for record in bgms:
        if record["cid"] in songs:
            refs[record["cid"]].append(record)
    tracks = []
    for cid, s in songs.items():
        aid = s["albumCid"]
        album = by_album.get(aid, {})
        ep = ep_index.get(cid, {})
        title = norm(s["name"])
        instrumental = title.endswith("(instrumental)") or cid in PAIR_HINTS
        pair = None
        if title.endswith("(instrumental)"):
            originals = [k for k in by_name.get(title.removesuffix("(instrumental)"), [])
                         if songs[k]["albumCid"] == aid]
            if len(originals) == 1:
                pair = originals[0]
        rows = refs.get(cid, [])
        flags = []
        if not pair and cid in PAIR_HINTS:
            other = PAIR_HINTS[cid]
            if songs.get(other, {}).get("albumCid") == aid:
                pair = other
                flags.append("check_instrumental_alias")
        if len(by_name[title]) != 1:
            flags.append("same_name")
        if any(x["match"] != "consistent" for x in rows):
            flags.append("check_bgm_link")
        if len(rows) > 1:
            flags.append("multiple_files")
        if rows and not any(x["uses"] for x in rows):
            flags.append("missing_usage")
        if ep and ep["match"] != "unique_title":
            flags.append("check_ep_alias")
        if ep and (len(ep["mv_cast"]) != 1 or ep["group"] or ep["open_list"]):
            flags.append("not_single_character")
        tracks.append(dict(cid=cid, name=s["name"], albumCid=aid, album=albums[aid],
                           artists=s["artists"], url=f"{MSR}/music/{cid}",
                           instrumental=instrumental, instrumental_of=pair,
                           category=album.get("category"), release_contexts=album.get("events", []),
                           ep=ep.get("title"), mv_cast=ep.get("mv_cast", []),
                           ep_events=ep.get("events", []), bgm_rows=[x["row"] for x in rows],
                           flags=flags))
    from .metadata import enrich
    from .discography import annotate, animation, concerts, external
    works = json.loads(PATH.read_bytes())
    notes = json.loads((OUT / "credit_notes.json").read_bytes())
    sources, album_refs = enrich(tracks, bgms, releases, eps, extras, works, notes)
    shows = list(concerts(works, tracks))
    themes = list(animation(works, tracks))
    annotate(tracks, shows, themes)
    tag_movements(tracks, bgms, movements)
    singles_index = external(music, extras)
    linked = [r for r in bgms if r["cid"] in songs]
    # Exclude *all* ambiguous versions of the same ID from these screen counts.
    consistent = [r for r in linked if len(refs[r["cid"]]) == 1 and r["match"] == "consistent"
                  and len(by_name[norm(r["title"])]) == 1]
    ep_matches = [e for e in eps if e["match"] == "unique_title"]
    role_pool = {e["cid"] for e in ep_matches if len(e["mv_cast"]) == 1
                 and not e["group"] and not e["open_list"]}
    bgm_pool = {r["cid"] for r in consistent if any(k in r["uses"] for k in
                ("战斗", "剧情", "首页场景", "主界面", "地图", "登录", "结算", "基建", "采购中心"))}
    print_counts = {
        "msr_tracks": len(tracks), "msr_albums": len(albums),
        "netease_album_links": sum("netease" in ref for ref in album_refs.values()),
        "live_items": sum(len(show["songs"]) for show in shows),
        "live_tracks": len({cid for show in shows for entry in show["songs"] for cid in entry["cids"]}),
        "animation_versions": len(themes), "special_singles": len(singles_index),
        "distinct_titles": len(set(t["name"] for t in tracks)),
        "instrumental_suffix": sum(norm(t["name"]).endswith("(instrumental)") for t in tracks),
        "instrumentals_including_hints": sum(t["instrumental"] for t in tracks),
        "paired_instrumentals": sum(bool(t["instrumental_of"]) for t in tracks),
        "prts_game_rows": len(bgms), "game_rows_linked": len(linked),
        "linked_game_cids": len(refs), "game_match": dict(Counter(r["match"] for r in bgms)),
        "game_single_link_unique_title": len(consistent), "game_context_pool": len(bgm_pool),
        "game_by_use": dict(Counter(k for r in consistent for k in r["uses"])),
        "with_stage_codes": sum(bool(r["stages"]) for r in consistent),
        "with_multiple_stage_codes": sum(len(r["stages"]) > 1 for r in consistent),
        "with_home_scene_name": sum(bool(r["home_scenes"]) for r in consistent),
        "boss_tag_in_battle": dict(Counter(r["boss_tag_match"] for r in consistent
                                           if r["boss_tag_match"] and "战斗" in r["uses"])),
        "ep_rows": len(eps), "ep_unique_matches": len(ep_matches),
        "ep_alias_matches": sum(e["match"] == "alias_review" for e in eps),
        "ep_with_cast": sum(bool(e["mv_cast"]) for e in ep_matches),
        "ep_single_cast_pool": len(role_pool), "game_or_single_cast_pool": len(role_pool | bgm_pool),
        "release_categories": dict(Counter(t["category"] for t in tracks if t["category"])),
        "release_events": sum(bool(t["release_contexts"]) for t in tracks),
        "movements": {name: sum(name in t["movements"] for t in tracks) for name in movements["groups"]},
        "extra_refs": dict(Counter(e["category"] for e in extras)),
        "track_metadata": {key: sum(bool(t.get(key)) for t in tracks) for key in
                           ("source", "date", "credits", "composers", "seconds", "anime", "concert", "movements")},
    }
    provenance = {
        "sources": {key: {"url": url, "fetched_utc": datetime.fromtimestamp(
            (CACHE / key).stat().st_mtime, timezone.utc).isoformat(timespec="seconds")}
                    for key, url in URLS.items() if key in ("msr", "albums", "prts-html", "stage", "story_review_table", *PAGES)},
        "wiki": {key: {"page": p["title"], "revision": p["revid"],
                       "url": f"https://prts.wiki/index.php?oldid={p['revid']}"}
                 for key, p in pages.items()},
        "credit": "PRTS 各页面贡献者。社区资料经抽取、整理与关联，适用 CC BY-NC-SA 4.0。"
                  "曲目和游戏素材权利归各权利人，未包含音频。",
        "license": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    }
    return {"summary": dict(counts=print_counts, **provenance), "tracks": tracks, "sources": sources,
            "bgm": bgms, "ep": eps, "releases": releases, "extra": extras, "album_links": album_refs,
            "concerts": shows, "animation": themes, "singles": singles_index, "movements": movements,
            "pools": {"game_context": sorted(bgm_pool), "single_mv_cast": sorted(role_pool)}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--refresh", action="store_true", help="refetch public metadata sources")
    modes.add_argument("--offline", action="store_true", help="read cached responses only")
    args = parser.parse_args()
    inputs = {k: load(k, args.refresh, args.offline) for k in URLS}
    if not args.offline and (args.refresh or not PATH.exists()):
        from .music_sources import fetch
        fetch()
    result = build(inputs)
    OUT.mkdir(exist_ok=True)
    for key, data in result.items():
        (OUT / f"{key}.json").write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps(result["summary"]["counts"], ensure_ascii=False, indent=2))
