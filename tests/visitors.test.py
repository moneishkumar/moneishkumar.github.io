"""Static visitor-widget checks; never load the external tracker in tests."""
from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
WIDGET_ID = "UNLU-VNFxZJ9OK2Q9WuXCGb3cOOLyI-To3cMm80X5fo"


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.sections = []
        self.scripts = []
        self.ids = []
        self.current_section = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag == "section":
            self.current_section = attrs.get("id")
            self.sections.append(self.current_section)
        if tag == "script":
            self.scripts.append((self.current_section, attrs))

    def handle_endtag(self, tag):
        if tag == "section":
            self.current_section = None


class VisitorsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text()
        cls.css = (ROOT / "assets/css/profile.css").read_text()
        cls.page = Page(cls.html)

    def test_map_is_after_affiliations(self):
        ids = self.page.sections
        self.assertEqual(ids.index("visitor-map"), ids.index("affiliations") + 1)
        self.assertLess(self.html.index('id="visitor-map"'), self.html.index("</main>"))

    def test_exact_owner_supplied_widget_over_https(self):
        widgets = [item for item in self.page.scripts if item[1].get("id") == "mapmyvisitors"]
        self.assertEqual(len(widgets), 1)
        section, attrs = widgets[0]
        self.assertEqual(section, "visitor-map")
        parsed = urlparse(attrs["src"])
        self.assertEqual(parsed.scheme, "https")
        self.assertEqual(parsed.netloc, "mapmyvisitors.com")
        self.assertEqual(parsed.path, "/map.js")
        self.assertEqual(parse_qs(parsed.query), {"cl": ["ffffff"], "w": ["300"], "t": ["n"], "d": [WIDGET_ID]})
        self.assertNotIn("globe.js", self.html)
        self.assertNotIn("mmvst_globe", self.html)
        self.assertEqual(attrs["type"], "text/javascript")
        self.assertNotIn("async", attrs)
        self.assertNotIn("defer", attrs)

    def test_no_other_new_tracking_or_precise_geolocation(self):
        remote = [a["src"] for _, a in self.page.scripts if a.get("src", "").startswith(("https:", "http:", "//"))]
        self.assertEqual(len(remote), 1)
        self.assertNotIn("navigator.geolocation", self.html)
        self.assertNotIn("privacyflow.js", self.html)
        self.assertNotIn("googletagmanager.com", self.html)

    def test_disclosure_and_no_script_fallback(self):
        self.assertIn("processes IP addresses and visit metadata", self.html)
        self.assertIn("does not request GPS access", self.html)
        self.assertIn("https://mapmyvisitors.com/b/policy", self.html)
        self.assertIn("<noscript>", self.html)
        self.assertNotIn("Visitor map setup is pending", self.html)
        self.assertNotIn("No visitor tracking is active yet", self.html)

    def test_centered_responsive_wrapper_and_cache_bust(self):
        self.assertIn("max-width: 360px", self.css)
        self.assertIn("margin: 22px auto", self.css)
        self.assertIn(".visitor-map-frame img, .visitor-map-frame iframe { max-width: 100%; }", self.css)
        self.assertIn("assets/css/profile.css?v=2", self.html)
        self.assertEqual(self.css.count("{"), self.css.count("}"))

    def test_preserves_unique_ids_and_existing_features(self):
        self.assertEqual(len(self.page.ids), len(set(self.page.ids)))
        self.assertEqual(self.html.count('class="paper"'), 8)
        self.assertIn("assets/js/papers.js?v=3", self.html)
        self.assertIn('href="focus/"', self.html)
        self.assertIn('id="affiliations"', self.html)


if __name__ == "__main__":
    unittest.main()
