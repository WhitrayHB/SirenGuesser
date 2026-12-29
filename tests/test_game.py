import unittest
from unittest.mock import patch

from tools.game import BANKS, CATEGORY, CATEGORIES, Game, TRACKS, display_answers, make_field, norm


def action(game, kind, answers=None):
    return dict(action=kind, round=game.round_key, stage=game.stage, answers=answers or {})


def correct(game):
    return {field["id"]: (display_answers(k, game.rubric[k]["accept"]) if k == CATEGORY else
            next(v for v in field["options"] if norm(v) in {norm(x) for x in game.rubric[k]["accept"]}))
            for k, field in game.fields.items()}


class GameTest(unittest.TestCase):
    def test_all_questions_can_be_answered(self):
        for mode, bank in BANKS.items():
            for cid, fields in bank.items():
                for k, spec in fields.items():
                    options = make_field(k, spec, cid)["options"]
                    self.assertEqual(len(options), len(set(options)))
                    hits = set(map(norm, spec["accept"])) & set(map(norm, options))
                    self.assertTrue(hits, (mode, cid, k))

    def test_full_games(self):
        for mode in BANKS:
            g = Game(mode, 20, 10)
            roots = set()
            total = 0
            for n in range(20):
                roots.add(TRACKS[g.cid]["instrumental_of"] or g.cid)
                view = g.state()
                self.assertEqual(view["number"], n+1)
                self.assertNotIn("result", view)
                self.assertEqual(view["remaining"], 60)
                g.update(action(g, "start"))
                payload = action(g, "submit", correct(g))
                result = g.update(payload)
                self.assertEqual(result["result"]["score"], result["result"]["possible"])
                total += result["result"]["score"]
                self.assertEqual(g.update(payload)["total"], total)
                g.update(action(g, "next"))
            self.assertEqual(len(roots), 20)
            self.assertEqual(len(g.state()["history"]), 20)
            self.assertEqual(g.state()["total"], total)

    def test_timing_and_cross_category(self):
        g = Game("mixed", 5, 15)
        g.deck, g.used = ["048713"], set()
        g.next_round()
        self.assertEqual(list(g.groups), CATEGORIES)
        with patch("tools.game.time.monotonic", return_value=20):
            g.update(action(g, "start"))
        with patch("tools.game.time.monotonic", return_value=56):
            self.assertEqual(g.update(action(g, "start"))["remaining"], 24)
        with patch("tools.game.time.monotonic", return_value=81):
            a = correct(g)
            a[CATEGORY].append("活动曲")
            r = g.update(action(g, "submit", a))["result"]
            self.assertTrue(r["timedOut"])
            self.assertEqual((r["score"],r["possible"]), (60,65))

    def test_wrong_and_blank(self):
        g = Game("mixed", 5, 15)
        wrong = next(n for n in g.state()["names"] if n != TRACKS[g.cid]["name"])
        self.assertEqual(g.update(action(g, "submit", {"曲目名称": wrong}))["total"], -5)
        g.update(action(g, "next"))
        self.assertEqual(g.update(action(g, "submit"))["total"], -5)


if __name__ == "__main__":
    unittest.main()
