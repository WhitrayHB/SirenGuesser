"""Build a reading index of live performances and non-playable releases."""
from collections import defaultdict
import html
import json
import re

from .collect import CACHE, norm, plain, table_lines
from .music_sources import ANIMATION, CONCERTS, PATH
from .verify import read, save

# These are programme names. A link associates the composition, never the live recording.
PROGRAM_ALIASES = {
    "迷航追踪": "迷航寻踪", "辑速狂飙": "缉速狂飙", "ManiFesto:": "ManiFesto",
    "ALL!!!": "好得不能再好了！泰拉投资大师课", "Tower Fierce": "高塔冲突",
    "Not Your Business Part.2": "Not Your Business",
}
ENTRY = re.compile(r"^!\s*(?:rowspan\s*=\s*\"?\d+\"?\s*\|)?\s*(\d+|ENC|\\)\s*$")


def extract_names(raw):
    text = re.sub(r"<span\b[^>]*>.*?</span>", "", raw)
    text = re.sub(r"\{\{color\|[^|]+\|([^{}]*)\}\}", r"\1", text)
    text = re.sub(r"\[\[([^]|]+)\|([^\]]+)\]\]", r"\2", text)
    text = html.unescape(text)
    label = plain(text)
    medley = re.search(r"（([^（）]+ \+ [^（）]+)）", label)
    if medley:
        return label, medley[1].split(" + ")
    translated = re.findall(r"''(.*?)''", text)
    original = re.sub(r"''.*?''", "", text)
    original = re.sub(r"\s*\((?:Full|Vocal) ver\.\)", "", original, flags=re.I)
    return label, re.split(r"\s+[+×]\s+", original.strip()) + translated


def programs(text, names):
    segment, pending = None, None
    entries = []
    for line in text.splitlines():
        if "colspan" in line and "background:" in line:
            segment = plain(line.rsplit("|", 1)[-1]).strip("'")
        if m := ENTRY.match(line):
            pending = m[1]
            continue
        if pending and line.startswith("|") and line != "|-":
            number, pending = pending, None
            raw = line[1:].strip()
            if raw.startswith("微型剧场"):
                continue
            label, candidates = extract_names(raw)
            ids = []
            for title in candidates:
                found = names.get(norm(PROGRAM_ALIASES.get(title.strip(), title.strip())), [])
                if len(found) == 1 and found[0] not in ids:
                    ids.append(found[0])
            entries.append(dict(number=number if number != "\\" else None, section=segment,
                                title=label, cids=ids))
        elif entries and re.match(r'^\|\s*style="background:#999;', line):
            info = line.split("|", 2)[-1]
            if not info.strip().startswith("出演") and not entries[-1].get("performers"):
                entries[-1]["performers"] = [plain(v) for v in re.split(r"<br\s*/?>", info) if plain(v)]
    return entries


def concerts(pages, tracks):
    names = defaultdict(list)
    for s in tracks:
        if not s["instrumental"]:
            names[norm(s["name"])].append(s["cid"])
    for year, key in enumerate(CONCERTS, 2021):
        page = pages[key]
        text = re.sub(r"<!--.*?-->", "", page["text"], flags=re.S)
        acts = text.split("== 演出节目 ==")[1].split("\n== ")[0].split("2023（线下返场） =")
        dates = re.findall(r"演出时间：'''([^\n]+)", text)
        recording = re.search(r"\[(https://www\.bilibili\.com/\S+) (?:线上|官方)录播\]", text)
        for i, block in enumerate(acts):
            songs = programs(block, names)
            if len(songs) < 20:
                raise ValueError(f"Please review programme markup in {key}")
            event = next(t["concert"] for t in tracks if t.get("concert", "").startswith(str(year)))
            yield dict(event=event + ("（2023 线下返场）" if i else ""),
                       date=dates[-1-i], source=f"https://prts.wiki/index.php?oldid={page['revision']}",
                       recording=recording[1] if not i and recording else None,
                       tentative=i > 0 or "部分节目名仅为猜测" in block, songs=songs)


def external(music, extras):
    """Do not insert unverified external recordings into the MSR resolver."""
    rows = []
    for line in music.split("== 单曲 ==")[1].split("== 专辑 ==")[0].splitlines():
        for cols in table_lines(line):
            rows.append(cols)
    refs = [e for e in extras if e["category"] not in ("独立单曲", "外服单曲", "动画主题歌")]
    data = []
    for ref, cols in zip(refs, rows, strict=True):
        entry = dict(ref)
        offset = (len(cols) == 5 and ref["category"] == "纪念曲") or ref["category"] == "季节单曲"
        name = cols[1] if offset else cols[0]
        if ref["title"] not in plain(name):
            raise ValueError(f"Unexpected entry in singles index {name}")
        raw = " ".join(cols)
        urls = re.findall(r"https://(?:www\.youtube\.com/watch\?v=|www\.bilibili\.com/video/)[\w-]+", raw)
        # A malformed video parameter is not a playable reference.
        urls = [url for url in urls if "youtube.com" not in url or len(url.split("=")[-1]) == 11]
        if urls:
            entry["videos"] = urls
        if ref["category"] == "季节单曲":
            entry["event"] = "四季的旋律 · " + ref["event"]
        if ref["category"] == "纪念曲" and "role_refs" in ref and ref["role_refs"]:
            entry["artist"] = "、".join(ref["role_refs"])
        data.append(entry)
    return data


def animation(pages, tracks):
    # A composition reused with a different cast is not proof that the EP
    # recording itself played on television. Keep those as unscored cross-links.
    index = {norm(s["name"]): s["cid"] for s in tracks if s.get("anime")}
    related = {"秋绪": "125013", "Lullabye": "125014"}
    for key in ANIMATION:
        page = pages[key]
        body = page["text"].split("== 主题歌 ==")[1].split("== 各话")[0]
        for role, group in re.findall(r"(?ms)^=== (.+?) ===\n(.*?)(?=^=== |\Z)", body):
            for block in re.split(r"(?m)^\* ", group)[1:]:
                heading = plain(block.splitlines()[0].replace("'''", ""))
                name, _, voice = heading.partition("/")
                name, _, episode = name.partition("（")
                name = name.strip()
                entry = dict(show=key.removeprefix("明日方舟："), title=name,
                             use=role.replace("插入曲", "插曲"), cid=index.get(norm(name)),
                             source=f"https://prts.wiki/index.php?oldid={page['revision']}#主题歌")
                original = name.removesuffix(" (Monster Siren Records)")
                if original in related:
                    entry["related_cid"] = related[original]
                if episode:
                    entry["episode"] = episode.rstrip("） ").replace(" ", "")
                if voice:
                    entry["vocals"] = voice.strip()
                for k, v in re.findall(r"(?m)^: ([^：\n]+)：(.+)$", block):
                    for field, tag in (("作曲", "composition"), ("演唱", "vocals"), ("作词", "lyricists"),
                                       ("编曲", "arrangement")):
                        if field in k.split("・"):
                            entry[tag] = plain(v)
                yield entry


def annotate(tracks, shows, themes):
    by_id = {t["cid"]: t for t in tracks}
    for show in shows:
        for song in show["songs"]:
            for cid in song["cids"]:
                tags = by_id[cid]["tags"]
                tags.append("音律联觉现场 · " + show["event"])
                if by_id[cid].get("concert") and song["section"]:
                    tags.append(song["section"])
    for theme in themes:
        if theme.get("related_cid"):
            by_id[theme["related_cid"]]["tags"].append(theme["show"] + " · 插曲原曲")
        if theme["cid"]:
            song = by_id[theme["cid"]]
            if song["anime"] != theme["show"]:
                raise ValueError(f"Incorrect animation match for {song['name']}")
            song["anime_use"] = theme["use"]
            song["anime_source"] = theme["source"]
            if theme.get("episode"):
                song["tags"].append(theme["episode"])
            if theme.get("vocals") and theme["vocals"] not in song["credits"]:
                song["credits"].append(theme["vocals"])
    for song in tracks:
        if song.get("anime"):
            song["tags"].extend([song["anime"], song["anime_use"]])
        song["tags"] = list(dict.fromkeys(song["tags"]))


if __name__ == "__main__":
    pages = json.loads(PATH.read_bytes())
    music = json.loads((CACHE / "prts-ep").read_bytes())["parse"]["wikitext"]
    shows = list(concerts(pages, read("tracks")))
    save("animation", list(animation(pages, read("tracks"))))
    singles = external(re.sub(r"<!--.*?-->", "", music, flags=re.S), read("extra"))
    save("concerts", shows)
    save("singles", singles)
    print(len(shows), "programmes,", sum(len(s["songs"]) for s in shows), "musical items,", len(singles), "singles")
