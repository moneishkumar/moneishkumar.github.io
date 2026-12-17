"""Local-only regression checks. Never send a live visit from tests."""
from html.parser import HTMLParser
import json
from pathlib import Path
import unittest
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.sections = []
        self.scripts = []
        self.ids = []
        self.mounts = []
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'section':
            self.sections.append(attrs.get('id'))
        if tag == 'script':
            self.scripts.append(attrs)
        if attrs.get('id') == 'visitor-heatmap':
            self.mounts.append(attrs)


class VisitorsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / 'index.html').read_text()
        cls.page = Page(cls.html)
        folder = ROOT / 'assets/visitors'
        cls.layout = (folder / 'map.html').read_text()
        cls.script = (folder / 'map.js').read_text()
        cls.centers = json.loads((folder / 'centers.json').read_text())

    def test_position_and_single_mount(self):
        ids = self.page.sections
        self.assertEqual(ids.index('visitor-map'), ids.index('affiliations') + 1)
        self.assertEqual(len(self.page.mounts), 1)
        section = self.html.split('<section id="visitor-map"')[1].split('</section>')[0]
        self.assertIn('id="visitor-heatmap"', section)
        self.assertIn('<noscript>', section)

    def test_counter_url(self):
        endpoint = urlparse(self.page.mounts[0]['data-endpoint'])
        self.assertEqual(endpoint.scheme, 'https')
        self.assertRegex(endpoint.netloc, r'^mk-homepage-views\.[a-z0-9-]+\.workers\.dev$')
        self.assertEqual(endpoint.path, '/views')
        self.assertFalse(endpoint.query or endpoint.fragment)

    def test_single_local_script_and_no_old_tracker(self):
        scripts = [s.get('src','') for s in self.page.scripts]
        self.assertEqual(sum(s.startswith('assets/visitors/map.js') for s in scripts), 1)
        self.assertFalse(any(s.startswith(('https:', 'http:', '//')) for s in scripts))
        for text in ['mapmyvisitors', 'navigator.geolocation', 'localStorage', 'document.cookie', 'Sample data']:
            self.assertNotIn(text, self.html+self.script+self.layout)
        self.assertIn("referrerPolicy: 'no-referrer'", self.script)
        self.assertIn("credentials: 'omit'", self.script)

    def test_atlas_and_controls(self):
        atlas = Page(self.layout)
        self.assertEqual(len(atlas.ids), len(set(atlas.ids)))
        self.assertGreater(len(self.centers), 240)
        for code in ['IN','US','GB','DE','ZA','BR','JP','AU']:
            self.assertIn('land-'+code, atlas.ids)
            self.assertEqual(len(self.centers[code]), 2)
        self.assertIn('id="world" class="heat"', self.layout)
        self.assertIn('prefers-reduced-motion', self.layout)
        self.assertIn('mode(true)', self.script)
        self.assertIn('No country counts yet', self.script)

    def test_preserves_homepage(self):
        self.assertEqual(len(self.page.ids), len(set(self.page.ids)))
        self.assertEqual(self.html.count('class="paper"'), 8)
        self.assertIn('assets/js/papers.js?v=3', self.html)
        self.assertIn('href="focus/"', self.html)


if __name__ == '__main__':
    unittest.main()
