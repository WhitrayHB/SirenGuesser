"""Regression tests for release identity, credits and new quiz groups."""
from datetime import date
import unittest

from tools.game import BANKS, CATEGORIES, EXAMPLES, GROUP, TRACKS
from tools.quiz import ANIME, ANIME_USE, CAST, CATEGORY, CONCERT, SOUNDTRACK, read, score


class MetadataTest(unittest.TestCase):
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
