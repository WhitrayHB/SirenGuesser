"""SirenGuesser metadata and Python reference implementation for score tests."""
import random
import secrets
import time
from pathlib import Path

from .quiz import (ANIME, ANIME_USE, CATEGORY, CATEGORIES, CONCERT, ENDING,
                   SOUNDTRACK, SPECIAL, norm, read, score, title_bank)

WEB = Path(__file__).resolve().parents[1] / "web"
TRACKS = {s["cid"]: s for s in read("tracks")}
BANKS = {"mixed": read("questions"), "title": title_bank(list(TRACKS.values()))}
BGM = read("bgm")
LABELS = {
    "歌名": "曲目名称", CATEGORY: CATEGORY,
    "EP 的 MV 中有谁或哪个组合（答出一个即可）": "MV 角色或组合",
    "EP 关联哪个活动": "关联活动", "出自哪个活动": "所属活动",
    "在该活动的什么位置播放": "活动内播放位置", "对应哪个首页场景": "首页场景",
    "出现在哪个集成战略主题（答出一个即可）": "集成战略主题",
    "在这个主题的什么位置播放": "主题内播放位置", ENDING: "对应结局",
    ANIME: "动画作品", ANIME_USE: "动画用途", CONCERT: "演出届次",
    SOUNDTRACK: "收录原声带", SPECIAL: "发行企划",
}
FIXED = {
    CATEGORY: CATEGORIES, ENDING: [f"{i}结局" for i in "一二三四五"],
    "在该活动的什么位置播放": ["活动主界面", "普通关卡", "BOSS 战"],
    "在这个主题的什么位置播放": ["地图界面", "普通关卡", "结局战"],
    ANIME_USE: ["原声配乐", "片头曲", "片尾曲", "插曲"],
}
POOLS = {}
for book in BANKS.values():
    for entry in book.values():
        for field, spec in entry.items():
            if field not in FIXED:
                POOLS.setdefault(field, set()).update(spec["accept"][:1] if field == "歌名" else spec["accept"])
POOLS = {k: sorted(v) for k, v in POOLS.items()}

GROUP = {
    "出自哪个活动": CATEGORIES[0], "在该活动的什么位置播放": CATEGORIES[0],
    "EP 的 MV 中有谁或哪个组合（答出一个即可）": CATEGORIES[1], "EP 关联哪个活动": CATEGORIES[1],
    "出现在哪个集成战略主题（答出一个即可）": CATEGORIES[2],
    "在这个主题的什么位置播放": CATEGORIES[2], ENDING: CATEGORIES[2],
    "对应哪个首页场景": CATEGORIES[3],
    ANIME: CATEGORIES[4], ANIME_USE: CATEGORIES[4], CONCERT: CATEGORIES[5],
    SOUNDTRACK: CATEGORIES[6], SPECIAL: CATEGORIES[7],
}
EXAMPLES = {c: [cid for cid, fields in BANKS["mixed"].items()
                if c in fields[CATEGORY]["accept"]] for c in CATEGORIES}
LIMIT = 60


def token():
    return secrets.token_urlsafe(14)


def recording_root(track):
    return track.get("same_recording_as") or track["instrumental_of"] or track["cid"]


def display_answers(field, accepted):
    if field in FIXED:
        names = {norm(v) for v in accepted}
        return [v for v in FIXED[field] if norm(v) in names]
    return accepted[:1] if field == "歌名" else accepted


def make_field(field, spec, cid):
    if field in FIXED:
        options = FIXED[field]
    else:
        correct = spec["accept"]
        excluded = {norm(v) for v in correct}
        if field == "歌名":
            root = recording_root(TRACKS[cid])
            excluded.update(norm(t["name"]) for t in TRACKS.values()
                            if recording_root(t) == root)
        distractors = [v for v in POOLS[field] if norm(v) not in excluded and len(v) <= 36]
        if field == "歌名":
            # Do not make a backing version the giveaway in every round.
            inst = TRACKS[cid]["instrumental"]
            distractors = [v for v in distractors if ("instrument" in v.lower()) == inst]
        options = random.sample(distractors, 3) + [random.choice(display_answers(field, correct))]
        random.shuffle(options)
    return {"id": LABELS[field], "options": options}


class Game:
    def __init__(self, mode, length, seconds):
        if mode not in BANKS or length not in [5, 10, 20] or seconds not in [10, 15, 30]:
            raise ValueError("Invalid settings")
        self.key = token()
        self.mode, self.length, self.seconds = mode, length, seconds
        self.deck = list(BANKS[mode])
        random.shuffle(self.deck)
        self.used, self.history = set(), []
        self.next_round()

    def next_round(self):
        while self.deck:
            cid = self.deck.pop()
            root = recording_root(TRACKS[cid])
            if root not in self.used:
                break
        else:
            raise ValueError("No more songs")
        self.used.add(root)
        self.cid, self.round_key = cid, token()
        self.offset = random.uniform(.08, .90)
        self.rubric = BANKS[self.mode][cid]
        self.fields = {k: make_field(k, v, cid) for k, v in self.rubric.items()}
        self.groups = {}
        if self.mode == "mixed":
            # Always offer choices. Opening a group must not confirm a guess.
            for category in CATEGORIES:
                options = [f for k, f in self.fields.items() if GROUP.get(k) == category]
                if not options:
                    decoy = random.choice(EXAMPLES[category])
                    options = [make_field(k, v, decoy) for k, v in BANKS["mixed"][decoy].items()
                               if GROUP.get(k) == category]
                self.groups[category] = options
        self.stage, self.answers, self.started = "guess", {}, None

    def remaining(self):
        return max(0, LIMIT - (time.monotonic() - self.started)) if self.started else LIMIT

    def state(self):
        played = len(self.history)
        view = dict(game=self.key, stage=self.stage, round=self.round_key, length=self.length,
                    mode=self.mode, seconds=self.seconds, offset=self.offset,
                    number=played + int(self.stage in ("guess", "detail")),
                    total=sum(r["score"] for r in self.history),
                    scores=[r["score"] for r in self.history])
        if self.stage == "guess":
            view.update(names=self.fields["歌名"]["options"], groups=self.groups,
                        remaining=self.remaining(), started=self.started is not None)
        if self.stage == "result":
            view["result"] = self.history[-1]
        elif self.stage == "end":
            view["history"] = self.history
        return view

    def update(self, data):
        action = data["action"]
        if action == "resume":
            return self.state()
        if data["round"] != self.round_key or data["stage"] != self.stage:
            return self.state()  # A duplicate tap or retry cannot award points twice.
        if self.stage == "result" and action == "next":
            if len(self.history) >= self.length:
                self.stage = "end"
            else:
                self.next_round()
        elif self.stage == "guess":
            if action == "start":
                if self.started is None:
                    self.started = time.monotonic()
            elif action == "replace" and self.started is None:
                self.next_round()
            elif action == "submit":
                answers = data["answers"]
                selected = answers.get(CATEGORY, [])
                if not isinstance(selected, list) or not all(v in self.groups for v in selected):
                    raise ValueError("Invalid category")
                for key, field in self.fields.items():
                    value = answers.get(field["id"])
                    if key == CATEGORY:
                        self.answers[key] = list(dict.fromkeys(selected))
                    elif value in field["options"] and (key not in GROUP or GROUP[key] in selected):
                        self.answers[key] = value
                self.reveal()
            else:
                raise ValueError("Invalid action")
        return self.state()

    def reveal(self):
        points, breakdown = score(self.rubric, self.answers)
        song = TRACKS[self.cid]
        details = [dict(label=LABELS[k], value=self.answers.get(k),
                        correct=display_answers(k, spec["accept"]), points=breakdown[k], possible=spec["points"])
                   for k, spec in self.rubric.items()]
        wiki = next((BGM[i]["source"] for i in song["bgm_rows"]
                     if BGM[i]["match"] == "consistent"), None)
        self.history.append(dict(name=song["name"], album=song["album"], url=song["url"],
                                 timedOut=self.remaining() < .35, score=points, possible=sum(f["points"] for f in self.rubric.values()),
                                 details=details, wiki=wiki))
        self.stage = "result"
