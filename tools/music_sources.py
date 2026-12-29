"""Read public PRTS album and performance credits in small MediaWiki batches."""
import argparse
import json
import re
from pathlib import Path
from time import sleep
from urllib.parse import urlencode
from urllib.request import Request, urlopen

CACHE = Path(__file__).resolve().parents[1] / ".cache"

PATH = CACHE / "music-pages.json"
CONCERTS = ["音律联觉/2021", "音律联觉/灯下定影", "音律联觉/愚夜密函",
            "音律联觉/不觅浪尘", "音律联觉/熠曲丰碑", "音律联觉/昔时我见"]
ANIMATION = ["明日方舟：黎明前奏", "明日方舟：冬隐归路", "明日方舟：焰烬曙明",
             "鲤氏侦探事务所", "小刻的画图写话"]


def page_name(cell):
    match = re.search(r"\[\[([^#|\]]+)", cell)
    return match[1] if match else None


def titles(text):
    from .collect import table_lines
    names = ["音律联觉", *CONCERTS, *ANIMATION]
    for row in table_lines(text):
        name = page_name(row[0])
        if name and not name.startswith(("文件:", "分类:")):
            names.append(name)
    return list(dict.fromkeys(names))


def fetch(missing_only=False):
    text = json.loads((CACHE / "prts-ep").read_bytes())["parse"]["wikitext"]
    names = titles(re.sub(r"<!--.*?-->", "", text, flags=re.S))
    pages = json.loads(PATH.read_bytes()) if missing_only and PATH.exists() else {}
    names = [name for name in names if name not in pages]
    for start in range(0, len(names), 20):
        batch = names[start:start+20]
        url = "https://prts.wiki/api.php?" + urlencode(dict(
            action="query", titles="|".join(batch), prop="revisions", rvprop="ids|content",
            rvslots="main", redirects=1, format="json", formatversion=2))
        req = Request(url, headers={"User-Agent": "SirenGuesser/1.0 (music credits)"})
        with urlopen(req, timeout=45) as response:
            result = json.load(response)
        if "continue" in result or not result.get("batchcomplete"):
            raise ValueError("Incomplete MediaWiki response")
        query = result["query"]
        redirects = {r["from"]: r["to"] for k in ("normalized", "redirects") for r in query.get(k, [])}
        by_title = {page["title"]: page for page in query["pages"]}
        for name in batch:
            target = redirects.get(name, name)
            page = by_title[redirects.get(target, target)]
            if "missing" in page:
                continue
            revision = page["revisions"][0]
            pages[name] = dict(title=page["title"], revision=revision["revid"],
                               text=revision["slots"]["main"]["content"])
        print(start + len(batch), "/", len(names), flush=True)
        sleep(.5)
    PATH.write_text(json.dumps({k: pages[k] for k in sorted(pages)}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", required=True)
    parser.add_argument("--missing-only", action="store_true")
    fetch(parser.parse_args().missing_only)
