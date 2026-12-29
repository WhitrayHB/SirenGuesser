"""Map 曲谱 event membership separately from album and quiz attribution."""
from collections import defaultdict
import re

# Search hints only. A place/faction is not an extra quiz answer or a formal movement.
ALIASES = {
    "为了明日": ["主线", "主题曲"], "方舟": ["罗德岛"], "燎原": ["乌萨斯"],
    "那被祝福的": ["拉特兰"], "山雪与银铁": ["谢拉格"], "七丘的新芽": ["叙拉古"],
    "霓虹之下": ["卡西米尔"], "岁岁今朝": ["岁家", "大炎"],
    "摘取未来之人": ["莱茵生命", "哥伦比亚"], "自海渊的一瞥": ["阿戈尔", "深海猎人"],
    "高塔迷影": ["莱塔尼亚"], "薪火重燃": ["塔拉"], "夏日律动": ["夏活"],
}
ALTERNATES = {"红丝绒·复刻": "红丝绒", "火蓝之心2020": "火蓝之心", "将进酒先导 PV": "将进酒"}
OPERATIONS = {
    "Operation Pyrite": "黄铁行动", "Operation Blade": "利刃行动", "Operation Cinder": "燃灰行动",
    "Operation Lead Seal": "铅封行动", "Operation Spectrum": "光谱行动", "Operation Wild Scales": "蛮鳞行动",
}


def label_contracts(releases, eps, bgms):
    # Restrict to the CC albums and menu links. 源石尘行动 and 水晶箭行动 are collaborations.
    actions = {ref.split("/", 1)[1] for row in bgms for ref in row["menu_refs"] if ref.startswith("危机合约/")}
    actions.update(event for a in releases if a["title"].startswith("危机合约") for event in a["events"])
    for entry in [*releases, *eps]:
        entry["events"] = ["危机合约·" + e if e in actions else e for e in entry["events"]]


def movement_index(page, story):
    text = re.sub(r"<!--.*?-->", "", page["wikitext"], flags=re.S)
    groups = {name: dict(code=code, aliases=ALIASES.get(name, []), events=[], crossings=[])
              for code, name in re.findall(r"\{\{/概览\|([^|]+)\|([^|]+)\|", text)}
    main = [row for row in story.values() if row["entryType"] == "MAINLINE"]
    groups["为了明日"]["events"] = [r["name"] for r in sorted(main, key=lambda r: int(r["id"].split("_")[1]))]
    # Only /乐章 entries declare membership. /交点 identifies a story visited from another movement.
    for section in re.split(r"(?m)^==(?=[^=])", text)[1:]:
        title = section.split("==", 1)[0].removeprefix("主题曲 ")
        if title not in groups:
            continue
        group = groups[title]
        for name, movement in re.findall(r"\|名称=([^|\n]+)\s*\|乐章=([^|\n]+)", section):
            if title != movement.strip():
                raise ValueError(f"Unexpected movement for {name}")
            group["events"].append(name.strip())
        group["crossings"] = re.findall(r"\{\{/交点\|(?:流入=1\|)?名称=([^|\n]+)", section)
    events = [e for g in groups.values() for e in g["events"]]
    unknown = set(events) - {r["name"] for r in story.values()}
    if unknown or len(events) != len(set(events)) or any(not g["events"] for g in groups.values()):
        raise ValueError(f"Review the movement templates and game story names: {unknown}")
    return dict(source=f"https://prts.wiki/index.php?oldid={page['revid']}", groups=groups)


def stage_events(stages, story, movements):
    """Match full stage links, including the name. Two different events used SV-1 to SV-7."""
    events = {e for g in movements["groups"].values() for e in g["events"]}
    names = {k: r["name"] for k, r in story.items() if r["entryType"] != "NONE" and r["name"] in events}
    candidates = defaultdict(set)
    for sid, row in stages.items():
        if not row["code"] or not row["name"]:
            continue
        key = sid.split("_")[0]
        key = {"a001": "1stact", "a003": "act3d0"}.get(key, key)
        chapter = re.match(r"^(?:main|sub|hard|tough|st|easy)_(\d+)-", sid)
        if chapter:
            key = f"main_{int(chapter[1])}"
        elif key == "tr":
            key = row["zoneId"]
        candidates[row["code"] + " " + row["name"]].add(names.get(key))
    return {key: next(iter(opts)) for key, opts in candidates.items() if len(opts) == 1 and None not in opts}


def tag_movements(tracks, bgms, movements):
    groups = movements["groups"]
    lookup = {event: name for name, group in groups.items() for event in group["events"]}
    roots = {s["cid"]: s for s in tracks}
    for song in tracks:
        releases = song["release_contexts"]
        if len(releases) > 1 and all(e.startswith("危机合约·") for e in releases):
            # The first two compilation albums each contain three operations.
            op, = [name for prefix, name in OPERATIONS.items() if song["name"].startswith(prefix)]
            event = "危机合约·" + op
            if event not in releases:
                raise ValueError(f"Recheck CC album for {song['name']}")
            releases = song["release_contexts"] = [event]
        if song.get("ep_origin"):
            song["ep_events"] = roots[song["ep_origin"]]["ep_events"]
        events = []
        for i in song["bgm_rows"]:
            row = bgms[i]
            if row["match"] == "consistent":
                events.extend(ref for ref in row["menu_refs"] if ref in lookup)
                events.extend(row["stage_events"].values())
        # Some chapter soundtracks have no event cell in the PRTS release table.
        chapter = song["album"].removesuffix("OST")
        if not releases and song["category"] == "游戏原声" and chapter in groups["为了明日"]["events"]:
            releases = song["release_contexts"] = [chapter]
        song["game_events"] = list(dict.fromkeys(events))
        linked = [ALTERNATES.get(e, e) for e in releases + song["ep_events"] + events]
        song["movements"] = list(dict.fromkeys(lookup[e] for e in linked if e in lookup))
        aliases = [key for name in song["movements"] for key in groups[name]["aliases"]]
        song["tags"] = list(dict.fromkeys(song["tags"] + aliases))
