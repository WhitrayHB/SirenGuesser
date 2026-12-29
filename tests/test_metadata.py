"""Regression tests for release identity, credits and new quiz groups."""
from datetime import date
import unittest

from tools.game import BANKS, CATEGORIES, EXAMPLES, GROUP, TRACKS, recording_root
from tools.check_albums import compare
from tools.build_static import catalog
from tools.movements import ALTERNATES
from tools.quiz import ANIME, ANIME_USE, CAST, CATEGORY, CONCERT, SOUNDTRACK, read, score


class MetadataTest(unittest.TestCase):
    def test_movement_membership_and_search(self):
        groups = read("movements")["groups"]
        db = catalog({})
        self.assertEqual(len(groups), 14)
        sui = ["洪炉示岁", "画中人", "将进酒", "登临意", "春分", "怀黍离", "相见欢", "镜中集", "辞岁行"]
        self.assertEqual(groups["岁岁今朝"]["events"], sui)
        self.assertEqual(groups["七丘的新芽"]["events"], ["叙拉古人", "揭幕者们", "十字路口"])
        self.assertNotIn("七丘的新芽", db["eventKeywords"]["喧闹法则"])  # Only a crossing.
        for name, group in groups.items():
            for event in group["events"]:
                self.assertEqual(db["eventKeywords"][event], [name, *group["aliases"]])
                linked = [s for s in db["songs"].values() if event in s["events"]]
                self.assertTrue(linked, event)
                for song in linked:
                    self.assertIn(name, song["movements"])
                    self.assertTrue(set(group["aliases"]) <= set(song["tags"]))
        for alias, event in ALTERNATES.items():
            self.assertEqual(db["eventKeywords"][alias], db["eventKeywords"][event])
        rows = {r["title"]: r for r in read("bgm") if "SV-1" in r["stages"]}
        self.assertEqual(rows["短兵相接"]["stage_events"]["SV-1"], "乌萨斯的孩子们")
        self.assertEqual(rows["自海中来"]["stage_events"]["SV-1"], "覆潮之下")
        self.assertIn("洪炉示岁", TRACKS["048744"]["game_events"])
        self.assertNotIn("洪炉示岁", TRACKS["048744"]["release_contexts"])
        self.assertEqual(db["songs"]["232226"]["root"], "880398")

    def test_operation_names(self):
        songs = catalog({})["songs"]
        cc = {ref.split("/", 1)[1] for row in read("bgm") for ref in row["menu_refs"]
              if ref.startswith("危机合约/")}
        found = {v for s in songs.values() for v in s["events"]}
        self.assertTrue({"危机合约·" + e for e in cc} <= found)
        self.assertFalse(found & cc)
        self.assertTrue({"水晶箭行动", "源石尘行动"} <= found)
        self.assertEqual(songs["048747"]["events"], ["危机合约·黄铁行动"])
        self.assertEqual(songs["953923"]["events"], ["危机合约·黄铁行动"])
        self.assertEqual(songs["880378"]["fields"]["所属活动"], ["危机合约·利刃行动"])
        self.assertEqual(songs["048742"]["fields"]["关联活动"], ["危机合约·荒芜行动"])
        self.assertEqual(songs["697687"]["fields"]["所属活动"], ["危机合约·涤墨作战"])
        for s in songs.values():
            for field in ("所属活动", "关联活动", "发行企划"):
                self.assertFalse(set(s.get("fields", {}).get(field, [])) & cc)

    def test_sources_and_membership(self):
        albums = read("album_links")
        sources = set(read("sources").values())
        ids = [cid for album in albums.values() for cid in album["cids"]]
        self.assertCountEqual(ids, TRACKS.keys())
        for cid, song in TRACKS.items():
            album = albums[song["albumCid"]]
            self.assertIn(cid, album["cids"])
            self.assertIn(song["source"], sources)
            self.assertEqual(song["date"], date.fromisoformat(song["date"]).isoformat())
            self.assertTrue(all(name.strip() for name in song["credits"]))
            self.assertGreater(song.get("seconds", 1), 0)
        self.assertNotEqual(albums["7774"]["netease"], albums["0242"]["netease"])
        self.assertTrue(albums["3884"]["netease"].endswith("387406299"))

    def test_groups(self):
        for label in CATEGORIES:
            self.assertTrue(EXAMPLES[label])
        for cid, row in BANKS["mixed"].items():
            self.assertEqual(set(row[CATEGORY]["accept"]),
                             {GROUP[k] for k in row if k in GROUP}, cid)
        self.assertFalse(set(EXAMPLES["其他游戏原声"]) & set(EXAMPLES["活动曲"]))
        self.assertEqual(set(TRACKS) - set(BANKS["mixed"]), {"232226"})
        self.assertEqual(recording_root(TRACKS["232226"]), recording_root(TRACKS["880398"]))
        self.assertNotEqual(recording_root(TRACKS["697648"]), recording_root(TRACKS["880361"]))

    def test_album_cross_check(self):
        report = read("album_checks")
        self.assertFalse(report["differences"])
        self.assertCountEqual([cid for ids in report["orders"].values() for cid in ids], TRACKS.keys())
        for aid, ids in report["orders"].items():
            self.assertTrue(all(TRACKS[cid]["albumCid"] == aid for cid in ids))
        index = {"0001": {"name": "A", "cids": ["123456"]}}
        docs = {"0001": {"name": "A", "songs": [["000001", "B"]]}}
        diff = compare(index, [], docs)["differences"]["0001"]
        self.assertEqual(diff["absent"], ["123456"])
        self.assertEqual(diff["additional"], ["000001"])
        self.assertEqual(diff["titles"], {"000001": "B"})
        docs["0001"]["songs"] *= 2
        with self.assertRaises(ValueError):
            compare(index, [], docs)

    def test_performances_and_recordings(self):
        shows = read("concerts")
        references = {cid for show in shows for entry in show["songs"] for cid in entry["cids"]}
        self.assertTrue(set(EXAMPLES["音律联觉"]) <= references <= set(TRACKS))
        self.assertTrue(any("渡星客" in x for x in TRACKS["306867"]["tags"]))
        self.assertNotIn(CONCERT, BANKS["mixed"]["125083"])  # A concert appearance only.
        self.assertIn("125083", references)
        self.assertEqual(TRACKS["779482"]["anime_use"], "片头曲")
        self.assertEqual(TRACKS["461140"]["anime_use"], "片尾曲")
        self.assertIn("第1、2、5、6话", TRACKS["779400"]["tags"])
        for theme in read("animation"):
            if theme.get("related_cid"):
                self.assertFalse(theme["cid"])
                self.assertNotIn(ANIME, BANKS["mixed"][theme["related_cid"]])
            if theme["cid"]:
                self.assertEqual(BANKS["mixed"][theme["cid"]][ANIME_USE]["accept"], [theme["use"]])
        for e in read("singles"):
            self.assertTrue(e["title"] and e.get("date") and e.get("artist"))
            for url in e.get("videos", []):
                self.assertRegex(url, r"^https://www\.(youtube\.com/watch\?v=|bilibili\.com/video/)")

    def test_versions_and_concert(self):
        bank = BANKS["mixed"]
        self.assertEqual(bank["880306"][ANIME]["accept"], ["焰烬曙明"])
        self.assertEqual(bank["880306"][ANIME_USE]["accept"], ["片尾曲"])
        self.assertNotIn(ANIME, bank["306852"])  # ALIVE is not ReoNa's Alive.
        self.assertEqual(bank["125047"][ANIME]["accept"], ["焰烬曙明"])
        self.assertEqual(bank["232255"][ANIME]["accept"], ["小刻的画图写话"])
        self.assertIn(SOUNDTRACK, bank["880361"])
        self.assertIn(ANIME, bank["697648"])
        self.assertEqual(bank["953938"][CONCERT]["accept"], ["2026 · 昔时我见"])
        self.assertEqual(bank["514575"][CATEGORY]["accept"], ["角色 EP", "音律联觉"])
        self.assertEqual(TRACKS["125083"]["composers"], ["Erik Castro"])
        self.assertIn("出苍白海", TRACKS["048782"]["release_contexts"])

    def test_backing_and_scoring(self):
        bank = BANKS["mixed"]
        for cid, song in TRACKS.items():
            if "ep_origin" in song:
                self.assertEqual(song["ep_origin"], song["instrumental_of"])
                self.assertEqual(bank[cid].get(CAST), bank[song["ep_origin"]].get(CAST))
                self.assertFalse(song["mv_cast"])
        self.assertEqual(score(BANKS["title"]["779457"], {"歌名": "Wanna Know Me? (Too Bad)"})[0], 10)
        self.assertEqual(score(BANKS["title"]["306858"], {"歌名": "wrong"})[0], 0)
        self.assertEqual(score(bank["306858"], {"歌名": "wrong"})[0], -5)
