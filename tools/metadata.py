"""Attach evidence to catalogue IDs. Album, song and performance are distinct scopes."""
from collections import Counter
import re

from .collect import credits, norm, plain
from .music_sources import CONCERTS

# Use the precise release, never a case-insensitive theme search (Alive vs ALIVE).
THEMES = {
    "6663": ("ACHE in PULSE", "MYTH & ROID"),
    "4517": ("ACHE in PULSE", "MYTH & ROID"),
    "7774": ("Fleeting Wish", "高垣彩阳"),
    "0242": ("Fleeting Wish", "kiyo"),
    "7765": ("Truth", "糸奇はな"),
}
SPECIALS = {
    "953918": ("将进酒(单曲)", "将进酒先导 PV", "2022-01-27", ["宗立"]),
    "125011": ("Hold Onto The Light", "二周年特别直播", "2021-04-25", ["Gabe Reali"]),
    "880372": ("从那高地上远眺", "从那高地上远眺", "2020-06-18", []),
    "048709": ("Before & After", "Before & After", "2023-06-28", ["Erik Castro"]),
    "306813": ("Revealing", "Revealing", "2023-11-01", ["Sterling Maffe"]),
}
LABELS = {"OP": "片头曲", "ED": "片尾曲", "IN": "插曲"}

# Compared with the track lists of these exact releases. Preserve the original
# MSR name as the answer and expose alternate spellings only within the album.
ALIASES = {
    "880394": "Dribbling Fever", "232231": "碧い瞳の中に", "461135": "Don't Waste the Joke",
    "306807": "ALL!!!", "232258": "银凇止境", "306810": "迷航追踪", "779424": "Tower Fierce",
    "125007": "Hunter`s Song", "697654": "深海梦呓", "514571": "A Grand Adventureа",
    "514575": "ManiFesto:", "232208": "Абсолютный нуль температуры(absolute zero)",
}


def ep_staff(text):
    # Two EPs start with a separate intro. The last credit block is the title song.
    section = text.split("== 歌词")[0].replace("'''", "")
    for field, label in (("composers", "作曲"), ("vocalists", "演唱"), ("lyricists", "作词")):
        values = re.findall(r"(?m)^[ |:*]*" + label + r"[ ：:]+([^\n]+)", section)
        if values:
            value = re.sub(r"^(Composer|Vocal[s]?|Lyrics?)[ ：:]+", "", plain(values[-1]), flags=re.I)
            if not re.search(r"[<>{}\[\]|=:：]|https", value) and len(value) < 135:
                names = credits(value)
                if names:
                    yield field, names


def track_lists(text):
    """Only match within the specified release. Ignore other editions and absent cells."""
    header = []
    for line in text.splitlines():
        if line.startswith("!"):
            header = [v.strip() for v in line[1:].split("||")]
        if not re.match(r"^\|\s*\d+\s*\|\|", line) or header[:2] != ["Track", "标题"]:
            continue
        cells = [v.strip() for v in line[1:].split("||")]
        if len(cells) != len(header):
            continue
        row = dict(zip(header, cells))
        name = re.sub(r"\((?:伴奏版|Inst\.)\)$", "(Instrumental)", plain(row["标题"]))
        detail = {"track_no": int(row["Track"])}
        length = re.fullmatch(r"(\d+):([0-5]\d)", row.get("时长", ""))
        if length:
            detail["seconds"] = int(length[1])*60 + int(length[2])
        for field in ("作曲", "作者", "艺术家"):
            value = row.get(field, "")
            if value and value not in ("--", "-", "—") and not re.search(r"rowspan|\{\{|colspan", value):
                names = credits(re.sub(r"(?:作曲|作词|编曲)[:：]", "/", value))
                detail["credits"] = names
                if field == "作曲":
                    detail["composers"] = names
        yield norm(name), detail


def album_links(tracks, pages):
    """Link to public album pages. Resolve multiple editions using explicit MSR links."""
    links = {}
    for s in tracks:
        aid = s["albumCid"]
        links.setdefault(aid, {"name": s["album"], "cids": [],
                               "msr": f"https://monster-siren.hypergryph.com/api/album/{aid}/detail"})
        links[aid]["cids"].append(s["cid"])
    for aid, album in links.items():
        source = next(s["source"] for s in tracks if s["albumCid"] == aid)
        album["source"] = source
        if not source:
            continue
        page = pages[source]
        records = re.sub(r"<!--.*?-->", "", page, flags=re.S).splitlines()
        ids, exact = set(), set()
        for line in records:
            found = re.findall(r"music\.163\.com/(?:#/|m/)?album\?id=(\d+)", line)
            ids.update(found)
            if any("/music/" + cid in line for cid in album["cids"]):
                exact.update(found)
        if len(exact or ids) == 1:
            album["netease"] = "https://music.163.com/album?id=" + next(iter(exact or ids))
        elif not ids:
            songs = re.findall(r"music\.163\.com/(?:#/)?song\?id=(\d+)", page)
            if len(set(songs)) == 1:
                album["netease_song"] = "https://music.163.com/song?id=" + songs[0]
    counts = Counter(a.get("netease") for a in links.values())
    for album in links.values():
        if "netease" in album and counts[album["netease"]] > 1:
            album["review_netease"] = album.pop("netease")
    return links


def enrich(tracks, bgm, releases, eps, extras, pages, credit_notes):
    by_id = {s["cid"]: s for s in tracks}
    by_album = {a["albumCid"]: a for a in releases if a["albumCid"]}
    by_ep = {e["cid"]: e for e in eps if e["cid"]}
    themes = {e["title"]: e for e in extras if e["category"] == "动画主题歌"}
    tables = {}
    sources = {name: f"https://prts.wiki/index.php?oldid={pages[name]['revision']}" for name in sorted(pages)}
    for name, page in pages.items():
        table = tables[name] = {}
        for title, detail in track_lists(page["text"]):
            table.setdefault(title, detail)
    for e in eps:
        body = re.sub(r"<!--.*?-->", "", pages[e["page"]]["text"], flags=re.S)
        video = re.search(r"(?i)bilibiliVideo\d?\s*\|\s*av\s*=\s*(\d+)", body)
        if video:
            e["video"] = f"https://www.bilibili.com/video/av{video[1]}"
        e.update(ep_staff(body))
    for e in extras:
        if e.get("page") in sources:
            e["source"] = sources[e["page"]]
        if e["category"] == "动画主题歌":
            e["cids"] = [s["cid"] for s in tracks if s["albumCid"] in THEMES
                         and THEMES[s["albumCid"]][0] == e["title"]]
    for song in tracks:
        cid, aid = song["cid"], song["albumCid"]
        album = by_album.get(aid, {})
        ep = by_ep.get(cid)
        # A backing track can prompt about its source EP. Do not copy any
        # in-game locations or claim that the backing track itself has an MV.
        root = by_id.get(song["instrumental_of"])
        if root:
            ep = by_ep.get(root["cid"])
        tags = [use for i in song["bgm_rows"] if bgm[i]["match"] == "consistent" for use in bgm[i]["uses"]]
        page, date = album.get("page"), album.get("date")
        names = []
        if ep:
            if not page:
                page, date = ep["page"], ep["date"]
            names = ep["credits"]
            if "composers" in ep:
                song["composers"] = ep["composers"]
            song["category"] = song["category"] or "EP"
            if ep["cid"] != cid:
                song["ep_origin"] = ep["cid"]
            tags.extend([ep["title"], *ep["subtitles"], *ep["compilations"], ep["occasion"].strip("【】")])
        if album.get("category") == "动画原声":
            song["anime"] = album["events"][0].removeprefix("明日方舟：")
            song["anime_use"] = "原声配乐"
        if aid in THEMES:
            page, artist = THEMES[aid]
            theme = themes[page]
            date, names = theme["date"], [artist]
            show = theme["show"].removeprefix("明日方舟：")
            song.update(category="动画主题歌", anime=show, anime_use=LABELS[theme["use"]], release_contexts=[show])
            if page == "Fleeting Wish":
                tags.extend(["第16话", "霜星"])
        if album.get("category") == "SP专辑" and "音律联觉" in album["title"]:
            song["concert"] = f"{date[:4]} · {album['events'][0]}"
            song["concert_source"] = sources[CONCERTS[int(date[:4])-2021]]
            tags.extend(["音律联觉", song["concert"]])
        if cid in SPECIALS:
            page, project, date, names = SPECIALS[cid]
            song.update(project=project, category="特别发行", release_contexts=[project])
        if ep and not ep["mv_cast"] and ep["events"]:
            song["project"] = ep["events"][0]
        if page:
            title = ALIASES.get(cid, song["name"])
            if root and "check_instrumental_alias" in song["flags"]:
                title = root["name"] + " (Instrumental)"
                if norm(title) not in tables[page]:
                    raise ValueError(f"Please recheck backing track {cid} in {page}")
            if title != song["name"] and norm(title) in tables[page]:
                tags.append(title)
            detail = tables[page].get(norm(title), {}) if cid != "232226" else {}
            if detail:
                song.update(detail)
            if page == "鲤氏侦探事务所OST":
                song["composers"] = ["Lawrence Ku 顾忠山"]
            if page in ("Under Tides", "Rewinding Breeze"):
                song["composers"] = ["Adam Gubman"]
            if page == "Loyal to the beat":
                song["composers"] = ["David Westbom"]
            if page in ("Fleeting Wish", "Truth", "ACHE in PULSE"):
                song["composers"] = ["林友树"] if page == "Fleeting Wish" else names
        notes = credit_notes.get(aid, {})
        if cid in notes.get("artists", {}):
            names = notes["artists"][cid]
            song["credit_source"] = notes["source"]
        song.update(date=date, source=sources.get(page),
                    credits=list(dict.fromkeys(names + song.get("credits", []) + song.get("composers", []))),
                    tags=list(dict.fromkeys(k for k in tags if k and k != song["name"])))
    # Same title, album, and media asset in the MSR detail responses. Do not
    # coalesce the two unrelated pairs of recordings that share a title.
    duplicate, canonical = by_id["232226"], by_id["880398"]
    if (duplicate["name"], duplicate["albumCid"]) != (canonical["name"], canonical["albumCid"]):
        raise ValueError("Recheck the two MSR entries for 意难平")
    duplicate.update(same_recording_as=canonical["cid"], credits=canonical["credits"],
                     composers=canonical["composers"], seconds=canonical["seconds"])
    return sources, album_links(tracks, {sources[k]: v["text"] for k, v in pages.items()})
