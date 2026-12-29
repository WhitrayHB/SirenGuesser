"""Catch stale published files and accidental expansion of the PHP allowlist."""
import json
import re
import unittest

from tools.build_static import OUTPUT, ROOT, STREAMS, catalog, pack, render, render_ids


class BuildTest(unittest.TestCase):
    def test_release_files_match_sources(self):
        current = render(catalog(json.loads(STREAMS.read_text("utf-8"))))
        self.assertTrue(current == OUTPUT.read_text("utf-8"), "Rebuild docs/index.html")
        self.assertEqual({p.name for p in OUTPUT.parent.iterdir()}, {"index.html", "config.js", ".nojekyll"})

    def test_allowed_tracks_match_catalogue(self):
        ids = (ROOT / "php" / "ids.php").read_text("utf-8")
        self.assertTrue(ids == render_ids(), "Rebuild php/ids.php")
        tracks = json.loads((ROOT / "data" / "tracks.json").read_text("utf-8"))
        self.assertEqual(re.findall(r"'([0-9]{6})'", ids), sorted(t["cid"] for t in tracks))

    def test_inline_catalogue_escapes_html(self):
        original = {"name": "</script> & 曲名"}
        encoded = pack(original)
        self.assertNotIn("<", encoded)
        self.assertEqual(json.loads(encoded), original)
