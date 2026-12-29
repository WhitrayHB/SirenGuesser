"""Check the catalog offline, optionally cross-check public game metadata and test byte ranges."""
import argparse
import json
import re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from .collect import OUT, MSR, CACHE, URLS, load

GAME = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/master/zh_CN/gamedata/"
SAMPLES = {"GA-1": "lga1", "GA-8": "lga", "4-10": "l4",
           "7-18": "l7", "SN-10": "lsn", "H6-4": "lh6"}


def read(key):
    return json.loads((OUT / f"{key}.json").read_bytes())


def save(key, doc):
    (OUT / f"{key}.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf8", newline="\n")


def check():
    tracks = read("tracks")
    index = {t["cid"]: t for t in tracks}
    bgm, eps, pools = read("bgm"), read("ep"), read("pools")
    summary = read("summary")["counts"]
    assert len(tracks) == len(index) == summary["msr_tracks"]
    assert len({t["albumCid"] for t in tracks}) == summary["msr_albums"]
    assert len(set(pools["single_mv_cast"]) | set(pools["game_context"])) == summary["game_or_single_cast_pool"]
    assert len(bgm) == summary["prts_game_rows"] and len(eps) == summary["ep_rows"]
    for i, row in enumerate(bgm):
        assert row["row"] == i
        if row["cid"] in index:
            assert i in index[row["cid"]]["bgm_rows"]
    for t in tracks:
        assert isinstance(t["cid"], str) and t["name"] and t["album"]
        assert all(bgm[i]["cid"] == t["cid"] for i in t["bgm_rows"])
        if t["instrumental_of"]:
            sibling = index[t["instrumental_of"]]
            assert not sibling["instrumental"] and sibling["albumCid"] == t["albumCid"]
        assert all("[" not in role and "|" not in role for role in t["mv_cast"])
    for cid in pools["game_context"]:
        i, = index[cid]["bgm_rows"]
        assert bgm[i]["match"] == "consistent" and bgm[i]["uses"]
    for cid in pools["single_mv_cast"]:
        assert len(index[cid]["mv_cast"]) == 1 and "not_single_character" not in index[cid]["flags"]
    assert index["048732"]["name"].endswith("（不屈）")
    assert set(index["880374"]["mv_cast"]) == {"德克萨斯", "能天使"}
    assert index["306858"]["mv_cast"] == ["煌"]
    print("Catalog checks passed")


def music_changes(node):
    if isinstance(node, list):
        for value in node:
            yield from music_changes(value)
    elif isinstance(node, dict):
        if node.get("actionType") == "PLAY_BGM":
            yield node["key"]
        for value in node.values():
            yield from music_changes(value)


def game_checks(fetch):
    URLS.update(stage=GAME + "excel/stage_table.json", audio=GAME + "excel/audio_data.json")
    stages = load("stage", fetch, not fetch)["stages"].values()
    bank = {b["name"]: b for b in load("audio", fetch, not fetch)["bgmBanks"]}
    codes = {s["code"] for s in stages}
    bgms = read("bgm")
    mentions = {code for r in bgms for code in r["stages"]}
    checked = []
    for code, key in SAMPLES.items():
        stage, = [s for s in stages if s["code"] == code and s["difficulty"] == "NORMAL"]
        URLS[key] = GAME + "levels/" + stage["levelId"].lower() + ".json"
        level = load(key, fetch, not fetch)
        events = []
        for event in [level["bgmEvent"], *music_changes(level)]:
            audio = bank["battle.ON_GAME_READY." + event]
            internal = re.sub(r"^m_|_loop$", "", audio["loop"].split("/")[-1])
            match, = [r for r in bgms if internal in r["file"].split() and code in r["stages"]]
            events.append(dict(event=event, file=internal, cid=match["cid"],
                               wiki_title=match["title"], wiki=match["source"]))
        checked.append(dict(code=code, stage_id=stage["stageId"], config=URLS[key],
                            opening=events[0], changes=events[1:]))
    save("stage_checks", dict(stage_table=URLS["stage"], audio_data=URLS["audio"],
                              distinct_mentions=len(mentions), codes_found=len(mentions & codes),
                              samples=checked))
    print("Stage and music event checks passed")


def playlist_check(fetch):
    original = load("msr", False, True)["data"]["list"]
    if not fetch and (CACHE / "msr-check").exists():
        assert original == load("msr-check", False, True)["data"]["list"]
    for key, endpoint in [("msr-home", "/"), ("music-html", "/music")]:
        if fetch:
            with urlopen(MSR + endpoint, timeout=25) as r:
                (CACHE / key).write_bytes(r.read())
        data = (CACHE / key).read_text("utf-8").split('"player":{"list":', 1)[1]
        embedded, _ = json.JSONDecoder().raw_decode(data)
        assert original == embedded
    print("Both website playlists match the API")


def probe():
    # Never store audio or expiring URLs. No full-track requests.
    results = []
    for cid in ("232202", "514585", "125083", "953915", "779433"):
        headers = {"Origin": "http://localhost:8080", "User-Agent": "SirenGuesser/0.1 (feasibility study)"}
        with urlopen(Request(f"{MSR}/api/song/{cid}", headers=headers), timeout=25) as r:
            song = json.load(r)["data"]
            api_cors = r.headers.get("Access-Control-Allow-Origin")
        url = urlsplit(song["sourceUrl"])
        if song["cid"] != cid or url.scheme != "https" or not url.hostname.endswith(".hycdn.cn"):
            raise ValueError(f"Check the response for {cid} before proceeding")
        headers["Range"] = "bytes=65536-66559"
        with urlopen(Request(url.geturl(), headers=headers), timeout=25) as r:
            received = len(r.read(1024))
            results.append(dict(cid=cid, api_cors=api_cors, http=r.status, mime=r.headers.get_content_type(),
                                content_range=r.headers.get("Content-Range"), bytes_read=received,
                                media_cors=r.headers.get("Access-Control-Allow-Origin")))
    save("range_checks", results)
    print("Audio ranges checked", [r["http"] for r in results])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--cached", action="store_true", help="also check the local website and game data cache")
    group.add_argument("--fetch", action="store_true", help="fetch website and game data to verify current catalog")
    parser.add_argument("--probe", action="store_true", help="probe 1 KiB at a nonzero offset on each of five songs")
    args = parser.parse_args()
    check()
    if args.cached or args.fetch:
        playlist_check(args.fetch)
        game_checks(args.fetch)
    if args.probe:
        probe()
