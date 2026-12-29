"""Cross-check the playlist with MSR's public album track lists, without requesting audio."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import re
from time import sleep
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from .collect import CACHE, MSR
from .verify import read, save


def check_names(tracks):
    """Compare public CDN asset names only in memory. No token, URL or audio is saved."""
    def resource(cid):
        req = Request(f"{MSR}/api/song/{cid}", headers={"User-Agent": "SirenGuesser/1.0 (music metadata)"})
        with urlopen(req, timeout=25) as response:
            song = json.load(response)["data"]
        name = urlsplit(song["sourceUrl"]).path.rsplit("/", 1)[-1]
        if song["cid"] != cid or not name:
            raise ValueError(f"Unrecognised MSR detail for {cid}")
        return name

    seen = {}
    for track in tracks:
        if "same_name" in track["flags"]:
            cid, title = track["cid"], track["name"]
            root = track.get("same_recording_as", cid)
            key = title, resource(cid)
            if seen.setdefault(key, root) != root:
                raise ValueError(f"Recording grouping changed for {title}")
    if len(seen) != len(set(seen.values())):
        raise ValueError("Previously shared recording now uses separate resources")
    print(len(seen), "distinct assets among repeated titles")


def fetch_order(aid, refresh):
    if not re.fullmatch(r"[0-9]{4}", aid):
        raise ValueError(f"Unexpected MSR album ID {aid}")
    path = CACHE / "album-orders" / aid
    if refresh or not path.exists():
        sleep(.45)
        url = f"{MSR}/api/album/{aid}/detail"
        request = Request(url, headers={"User-Agent": "SirenGuesser/1.0 (album metadata)"})
        with urlopen(request, timeout=25) as response:
            album = json.load(response)["data"]
        if not album or album["cid"] != aid:
            raise ValueError(f"Unexpected MSR response for {aid}")
        order = {"name": album["name"], "songs": [[s["cid"], s["name"]] for s in album["songs"]]}
        path.write_text(json.dumps(order, ensure_ascii=False), encoding="utf-8")
    return json.loads(path.read_bytes())


def compare(albums, tracks, details):
    official = {t["cid"]: t for t in tracks}
    orders, exceptions = {}, {}
    for aid, ref in albums.items():
        detail = details[aid]
        actual = [cid for cid, _ in detail["songs"]]
        expected = set(ref["cids"])
        if not actual or len(set(actual)) != len(actual):
            raise ValueError(f"Empty album or duplicate IDs in {aid}")
        diff = {}
        if detail["name"] != ref["name"]:
            diff["name"] = detail["name"]
        if expected != set(actual):
            diff["absent"] = sorted(expected - set(actual))
            diff["additional"] = sorted(set(actual) - expected)
        for cid, name in detail["songs"]:
            if cid not in official or official[cid]["name"] != name:
                diff.setdefault("titles", {})[cid] = name
        if diff:
            exceptions[aid] = diff
        orders[aid] = actual
    return dict(orders=orders, differences=exceptions)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    opts = parser.add_mutually_exclusive_group()
    opts.add_argument("--fetch", action="store_true", help="fetch missing details, resume interrupted runs")
    opts.add_argument("--refresh", action="store_true", help="refresh all album details")
    parser.add_argument("--names", action="store_true", help="compare media identifiers of same-name entries")
    args = parser.parse_args()
    index = read("album_links")
    if args.names:
        check_names(read("tracks"))
    if args.fetch or args.refresh:
        (CACHE / "album-orders").mkdir(parents=True, exist_ok=True)
        with ThreadPoolExecutor(max_workers=2) as pool:
            docs = {}
            for aid, doc in zip(index, pool.map(lambda aid: fetch_order(aid, args.refresh), index)):
                docs[aid] = doc
                if len(docs) % 25 == 0:
                    print(len(docs), "/", len(index), flush=True)
        report = compare(index, read("tracks"), docs)
        save("album_checks", report)
    else:
        report = read("album_checks")
        if set(report["orders"]) != set(index):
            raise ValueError("Recheck album membership after catalogue updates")
        for aid, ids in report["orders"].items():
            if aid not in report["differences"] and sorted(ids) != sorted(index[aid]["cids"]):
                raise ValueError(f"Changed playlist for {aid}")
    print(len(report["orders"]), "albums checked. Differences:", report["differences"])
