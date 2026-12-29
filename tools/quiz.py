"""Build the quiz rubric and verify scoring."""
import argparse
from collections import defaultdict
import json
import re
from urllib.parse import urlencode

from .collect import URLS, load, norm, unique, index_names
from .verify import read, save, GAME

THEMES = ["傀影与猩红孤钻", "水月与深蓝之树", "探索者的银凇止境",
          "萨卡兹的无终奇语", "岁的界园志异", "沉沦者的黑流树海"]
# Require evidence for the specific use within an event, independent of album attribution.
ACTIVITY = {
    "697636": ("吾导先路", ["普通关卡", "普通战斗", "关卡战斗", "关卡", "GA-1"]),
    "125083": ("吾导先路", ["BOSS战", "BOSS", "首领战", "GA-8", "GA-EX-8"]),
    "048718": ("吾导先路", ["主界面", "活动主界面", "活动大厅", "大厅"]),
}
ENDING = "对应哪个结局（答出一个即可）"
CATEGORY = "曲目分类"
CATEGORIES = ["活动曲", "角色 EP", "集成战略", "首页音乐", "动画音乐", "音律联觉", "其他游戏原声", "特别发行"]
ANIME = "出自哪部动画"
ANIME_USE = "在动画中用作什么"
CONCERT = "收录于哪届音律联觉的原声 EP"
SOUNDTRACK = "收录于哪张游戏原声带"
SPECIAL = "关联哪个发行企划"
CAST = "EP 的 MV 中有谁或哪个组合（答出一个即可）"
POINTS = 10
EXTRA_CATEGORY = 5
PENALTY = 5


def rogue_index(fetch):
    pages, finals = {}, defaultdict(dict)
    for i, theme in enumerate(THEMES, 1):
        key = f"is{i}"
        URLS[key] = "https://prts.wiki/api.php?" + urlencode(dict(
            action="parse", page=theme, prop="wikitext|revid", format="json", formatversion=2))
        page = load(key, fetch, not fetch)["parse"]
        pages[theme] = f"https://prts.wiki/index.php?oldid={page['revid']}#结局"
        text = re.split(r"\n==\s*结局\s*==\s*\n", page["wikitext"])[1].split("\n==")[0]
        for part in text.split(f"[[RO{i}-END-")[1:]:
            num = int(part.split("/")[0])
            for stage in re.findall(r"ISW-DF ([^|\]]+)", part):
                finals[theme][stage] = num
    URLS["audio"] = GAME + "excel/audio_data.json"
    audio = load("audio", False, not fetch)
    bank = {b["name"]: b for b in audio["bgmBanks"]}
    bgms = read("bgm")
    names = index_names({b["row"]: b["title"] for b in bgms})
    files = {key.casefold(): b for b in bgms for key in b["file"].split()}
    rows = []
    for m in audio["musics"]:
        if not m["id"].startswith("music_rogue_"):
            continue
        theme = THEMES[int(m["id"].split("_")[2]) - 1]
        b = bank.get(m["bank"], {})
        path = b.get("loop") or b.get("intro") or ""
        file = re.sub(r"^m_|_loop$|_intro$", "", path.split("/")[-1])
        r = files.get(file.casefold())
        method = "file"
        if r is None:
            i = unique(names, m["name"])
            r = bgms[i] if i is not None else {}
            method = "title_candidate" if r else "unlinked"
        # Explicit final-stage names only. Internal boss numbers can differ
        # from endings and a track can serve several endings.
        endings = {s: finals[theme][s] for s in r.get("is_battles", []) if s in finals[theme]}
        rows.append(dict(theme=theme, music_id=m["id"], title=m["name"].replace("\n", " "),
                         cid=r.get("cid"), bank=m["bank"], match=method, finals=endings,
                         bgm_source=r.get("source"), ending_source=pages[theme]))
    save("rogue", rows)
    return rows


def questions(rogue):
    tracks = {t["cid"]: t for t in read("tracks")}
    bgm = read("bgm")
    fields = defaultdict(dict)
    eps = {e["cid"]: e for e in read("ep") if e["cid"]}
    for cid, song in tracks.items():
        e = eps.get(song.get("ep_origin", cid))
        if e and e["mv_cast"] and (e["match"] == "unique_title" or e["cid"] in ("514575", "232231")):
            fields[cid][CAST] = e["mv_cast"]
    for cid, (event, uses) in ACTIVITY.items():
        assert event in tracks[cid]["release_contexts"]
        fields[cid].update({"出自哪个活动": [event], "在该活动的什么位置播放": uses})
    for cid in read("pools")["game_context"]:
        r = bgm[tracks[cid]["bgm_rows"][0]]
        if r["home_scenes"]:
            fields[cid]["对应哪个首页场景"] = r["home_scenes"]
        if cid in ACTIVITY:
            continue
        events = tracks[cid]["release_contexts"]
        menus = [ref.removeprefix("危机合约/") for ref in r["menu_refs"]]
        matched = [event for event in events if event in menus and event not in THEMES]
        if len(matched) == 1:
            if "战斗" not in r["uses"] and "地图" not in r["uses"]:
                fields[cid].update({"出自哪个活动": matched,
                                    "在该活动的什么位置播放": ["主界面", "活动主界面", "活动大厅", "大厅"]})
        if len(events) == 1 and events[0] not in THEMES and r["stages"] and "主界面" not in r["uses"]:
            # Do not treat a missing tag as proof this is a non-boss track.
            uses = (["BOSS战", "BOSS", "首领战"] if r["boss_tag_match"] else
                    ["关卡", "关卡战斗", "战斗", "普通战斗", "普通关卡", "作战"])
            fields[cid].update({"出自哪个活动": events, "在该活动的什么位置播放": uses})
    for row in rogue:
        cid = row["cid"]
        if not cid or row["match"] != "file":
            continue
        f = fields[cid]
        f.setdefault("出现在哪个集成战略主题（答出一个即可）", [])
        f["出现在哪个集成战略主题（答出一个即可）"].append(row["theme"])
        if row["finals"]:
            f["在这个主题的什么位置播放"] = ["结局战", "最终战", "决战", "BOSS战", "首领战", *row["finals"]]
            nums = set(row["finals"].values())
            f[ENDING] = [s for n in sorted(nums) for v in (str(n), "零一二三四五六"[n])
                         for s in (v, v+"结局", "第"+v+"结局", "结局"+v)]
        elif "MAP" in row["bank"]:
            f["在这个主题的什么位置播放"] = ["地图", "地图界面", "路线图", "地图页"]
        elif row["bank"].endswith(("normal1", "normal2")):
            f["在这个主题的什么位置播放"] = ["关卡", "战斗", "普通战斗", "普通关卡", "关卡战斗"]
    for cid, song in tracks.items():
        if song.get("anime"):
            fields[cid].update({ANIME: [song["anime"]], ANIME_USE: [song["anime_use"]]})
        if song.get("concert"):
            fields[cid][CONCERT] = [song["concert"]]
        if song.get("project"):
            fields[cid][SPECIAL] = [song["project"]]
        if song["category"] == "游戏原声" and cid not in fields:
            fields[cid][SOUNDTRACK] = [song["album"].strip()]
    result = {}
    for cid, parts in fields.items():
        song = tracks[cid]
        if song["cid"] == "232226":  # Duplicate 意难平 on the same album without a BGM link.
            continue
        ep_song = tracks[song.get("ep_origin", cid)]
        if len(ep_song["ep_events"]) == 1 and len(parts) == 1 and CAST in parts:
            parts["EP 关联哪个活动"] = ep_song["ep_events"]
        answers = [song["name"]]
        for idx in song["bgm_rows"]:
            alias = bgm[idx]["title"]
            if alias in ("旅者//征服者", "银凇止境", "……已至。") or norm(alias).replace("(", "").replace(")", "") == norm(song["name"]).replace("(", "").replace(")", ""):
                if alias and alias not in answers:
                    answers.append(alias)
        # Do not use an EP's promotional
        # event as evidence that a recording is the in-game activity track.
        predicates = ["出自哪个活动" in parts, any(k.startswith("EP 的") for k in parts),
                      any("集成战略" in k for k in parts), "对应哪个首页场景" in parts,
                      ANIME in parts, CONCERT in parts, SOUNDTRACK in parts, SPECIAL in parts]
        categories = [c for c, ok in zip(CATEGORIES, predicates) if ok]
        assert categories
        rubric = {"歌名": {"points": POINTS, "accept": answers},
                  CATEGORY: {"points": POINTS + (len(categories)-1)*EXTRA_CATEGORY, "accept": categories}}
        for prompt, options in parts.items():
            rubric[prompt] = {"points": POINTS, "accept": list(dict.fromkeys(options))}
        result[cid] = rubric
    save("questions", result)
    return result


def score(rubric, answers):
    """Only category is multi-select. Other fields take one valid answer."""
    awarded = {}
    for prompt, spec in rubric.items():
        raw = answers.get(prompt, "")
        if prompt == CATEGORY:
            selected = {norm(str(s)) for s in (raw if isinstance(raw, list) else [raw]) if s}
            valid = {norm(v) for v in spec["accept"]}
            count = len(selected & valid)
            awarded[prompt] = ((POINTS + EXTRA_CATEGORY*(count-1) if count else 0)
                               - PENALTY * len(selected - valid))
            continue
        answer = norm(str(raw))
        accepted = {norm(value) for value in spec["accept"]}
        penalty = PENALTY if CATEGORY in rubric else 0
        awarded[prompt] = (spec["points"] if answer in accepted else -penalty) if answer else 0
    return sum(awarded.values()), awarded


def score_match(bank, rounds, answers):
    """The host supplies a fixed question list. Unanswered rounds award zero."""
    if len(set(rounds)) != len(rounds):
        raise ValueError("Repeated track")
    scores = {cid: score(bank[cid], answers.get(cid, {})) for cid in rounds}
    maximum = sum(f["points"] for cid in rounds for f in bank[cid].values())
    return {"total": sum(s[0] for s in scores.values()), "max": maximum, "rounds": scores}


def title_bank(tracks):
    """Use all MSR IDs. In this mode, naming the original also counts for a backing track."""
    names = {s["cid"]: s["name"] for s in tracks}
    bank = {}
    for song in tracks:
        accepted = [song["name"]]
        if song["instrumental_of"]:
            accepted.append(names[song["instrumental_of"]])
        bank[song["cid"]] = {"歌名": {"points": POINTS, "accept": accepted}}
    return bank


def test(bank):
    titles = title_bank(read("tracks"))
    assert len(titles) == read("summary")["counts"]["msr_tracks"]
    for row in titles.values():
        assert score(row, {"歌名": row["歌名"]["accept"][0]})[0] == POINTS
    assert score(titles["697666"], {"歌名": "boiling blood"})[0] == POINTS
    for row in bank.values():
        assert score(row, {})[0] == 0
        full = {p: f["accept"] if p == CATEGORY else f["accept"][0] for p, f in row.items()}
        assert score(row, full)[0] == sum(f["points"] for f in row.values())
        assert score(row, {"歌名": row["歌名"]["accept"][0]})[0] == POINTS
        assert CATEGORY in row and all(f["points"] == POINTS for p, f in row.items() if p != CATEGORY)
    assert score(bank["125083"], {"出自哪个活动": "吾导先路", "在该活动的什么位置播放": "boss 战"})[0] == 20
    assert score(bank["232271"], {ENDING: "一结局"})[0] == score(bank["232271"], {ENDING: "2"})[0] > 0
    assert score(bank["232271"], {ENDING: "3"})[0] == -5
    assert score(bank["048713"], {ENDING: "四结局"})[0] == 10
    assert score(bank["048713"], {CATEGORY: "角色 EP"})[0] == score(bank["048713"], {CATEGORY: "集成战略"})[0] == 10
    assert score(bank["048713"], {CATEGORY: ["角色 EP", "集成战略"]})[0] == 15
    assert score(bank["048713"], {CATEGORY: ["角色 EP", "角色 EP"]})[0] == 10
    assert score(bank["048713"], {CATEGORY: CATEGORIES, "歌名": "Endospore"})[0] == 25 - PENALTY*(len(CATEGORIES)-2)
    assert score(bank["048713"], {CATEGORY: ["角色 EP","活动曲"]})[0] == 5
    assert score(bank["048713"], {ENDING: "3"})[0] == -5
    mv = next(p for p in bank["880374"] if p.startswith("EP 的"))
    assert score(bank["880374"], {mv: "能天使"})[0] == score(bank["880374"], {mv: "德克萨斯"})[0] > 0
    sample = score_match(bank, ["125083", "306858", "048713"], {
        "125083": {CATEGORY: "活动曲", "出自哪个活动": "吾导先路", "在该活动的什么位置播放": "BOSS 战"},
        "306858": {"歌名": "Boiling Blood", CATEGORY: "角色 EP", mv: "煌", "EP 关联哪个活动": "局部坏死"},
        "048713": {"歌名": "Endospore", CATEGORY: ["集成战略", "角色 EP"], mv: "水月", ENDING: "四结局"},
    })
    assert (sample["total"], sample["max"]) == (115, 145)
    assert score_match(bank, ["048713"], {})["total"] == 0
    print(len(titles), "titles,", len(bank), "pilot rubrics checked,", sum(ENDING in row for row in bank.values()),
          "with endings. Demo:", sample["total"], "/", sample["max"])
    return sample


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--cached", action="store_true", help="rebuild using local sources")
    group.add_argument("--fetch", action="store_true", help="refresh theme pages and use existing audio table if available")
    args = parser.parse_args()
    if args.fetch or args.cached:
        save("score_example", test(questions(rogue_index(args.fetch))))
    else:
        test(read("questions"))
