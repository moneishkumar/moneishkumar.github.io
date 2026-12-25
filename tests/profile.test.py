"""Structural checks for the homepage's affiliation and resource sections."""
from html.parser import HTMLParser
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]


class Element:
    def __init__(self, tag, attrs, parent=None):
        self.tag = tag
        self.attrs = dict(attrs)
        self.parent = parent
        self.children = []

    def inside(self, attribute, value):
        item = self
        while item:
            if value in item.attrs.get(attribute, "").split():
                return True
            item = item.parent
        return False


class Page(HTMLParser):
    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self, text):
        super().__init__()
        self.elements = []
        self.stack = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        parent = self.stack[-1] if self.stack else None
        element = Element(tag, attrs, parent)
        self.elements.append(element)
        if parent:
            parent.children.append(element)
        if tag not in self.VOID:
            self.stack.append(element)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return


class ProfileTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text()
        cls.page = Page(cls.html)
        cls.css = (ROOT / "assets/css/profile.css").read_text()

    def test_affiliations_follow_papers_inside_main(self):
        sections = [e for e in self.page.elements if e.tag == "section"]
        ids = [e.attrs.get("id") for e in sections]
        self.assertGreater(ids.index("affiliations"), ids.index("papers"))
        section = next(e for e in sections if e.attrs.get("id") == "affiliations")
        self.assertEqual(section.parent.tag, "main")
        self.assertEqual(section.attrs["aria-labelledby"], "affiliations-title")

    def test_five_local_logos_with_accessible_links(self):
        logos = [e for e in self.page.elements if e.tag == "img" and e.inside("class", "affiliation-logo")]
        self.assertEqual([e.attrs["alt"] for e in logos], [
            "IIIT Hyderabad", "Samsung Research", "Carnegie Mellon University", "NVIDIA", "Meta"
        ])
        for image in logos:
            self.assertTrue((ROOT / image.attrs["src"]).is_file())
            self.assertGreater(int(image.attrs["width"]), 0)
            self.assertGreater(int(image.attrs["height"]), 0)
            self.assertEqual(image.attrs["loading"], "lazy")
            self.assertEqual(image.parent.tag, "a")
            self.assertTrue(image.parent.attrs["aria-label"])
            self.assertEqual(image.parent.attrs["rel"], "noopener")

    def test_logo_types_and_safe_svg(self):
        folder = ROOT / "images/affiliations"
        self.assertTrue((folder / "iiit-hyderabad.jpg").read_bytes().startswith(b"\xff\xd8"))
        self.assertTrue((folder / "carnegie-mellon.png").read_bytes().startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertTrue((folder / "samsung-research.png").read_bytes().startswith(b"\x89PNG\r\n\x1a\n"))
        for name in ["meta.svg", "nvidia.svg"]:
            svg = ET.parse(folder / name).getroot()
            self.assertTrue(svg.tag.endswith("svg"))
            for element in svg.iter():
                self.assertNotIn(element.tag.rsplit("}", 1)[-1], {"script", "foreignObject"})
                self.assertFalse(any(key.startswith("on") for key in element.attrib))

    def test_profile_resource_links_and_decorative_icons(self):
        nav = next(e for e in self.page.elements if e.attrs.get("class") == "profile-links")
        self.assertEqual(nav.tag, "nav")
        self.assertEqual(nav.attrs["aria-label"], "Profile and resources")
        links = [e for e in nav.children if e.tag == "a"]
        self.assertEqual(len(links), 5)
        self.assertTrue(links[0].attrs["href"].startswith("mailto:"))
        self.assertIn("scholar.google.com/citations", links[1].attrs["href"])
        self.assertEqual(links[2].attrs["href"], "https://github.com/moneishkumar")
        self.assertEqual(links[3].attrs["href"], "https://www.linkedin.com/in/moneishkumar/")
        self.assertEqual(links[4].attrs["href"], "images/moneish_kumar_cv.pdf")
        for link in links:
            icon = next(child for child in link.children if child.tag == "svg")
            self.assertEqual(icon.attrs["aria-hidden"], "true")
            if link.attrs.get("target") == "_blank":
                self.assertIn("noopener", link.attrs["rel"])

    def test_header_consolidates_navigation(self):
        header = self.html.split('<header', 1)[1].split('</header>', 1)[0]
        self.assertNotIn('Moneish Kumar', header)
        self.assertIn('<h1>Moneish Kumar</h1>', self.html)
        self.assertEqual(self.html.count('class="profile-links"'), 1)
        self.assertIn('class="profile-links"', header)
        destinations = [e.attrs['href'] for e in self.page.elements if e.tag == 'a']
        resources = [e for e in self.page.elements if e.tag == 'a' and e.inside('class', 'profile-links')]
        for link in resources:
            self.assertEqual(destinations.count(link.attrs['href']), 1)
            self.assertTrue(link.attrs.get('title'))
            self.assertTrue(any(c.tag == 'span' for c in link.children))

    def test_blog_matches_home_navigation(self):
        from urllib.parse import urljoin

        blog = (ROOT / 'blog/index.html').read_text()
        self.assertNotIn('class="footer-links"', blog)
        bars = []
        for path, markup in [('/index.html', self.html), ('/blog/index.html', blog)]:
            page = Page(markup)
            self.assertIn('class="with-site-bar"', markup)
            styles = [urljoin(path, e.attrs['href']) for e in page.elements
                      if e.tag == 'link' and e.attrs.get('rel') == 'stylesheet']
            self.assertIn('/assets/css/profile.css?v=7', styles)
            links = [e for e in page.elements if e.tag == 'a' and e.inside('class', 'home-bar')]
            self.assertEqual(len(links), 7)
            directory = urljoin(path, './')
            for entry in (path, directory):
                with self.subTest(entry=entry):
                    destinations = [urljoin(entry, e.attrs['href']) for e in links
                                    if e.inside('class', 'site-links')]
                    self.assertEqual(destinations, ['/', '/blog/'])
                    active = [urljoin(entry, e.attrs['href']) for e in links
                              if e.attrs.get('aria-current') == 'page']
                    self.assertEqual(active, [directory])
            bars.append([(urljoin(path, e.attrs['href']), e.attrs.get('title'), e.attrs.get('rel'))
                         for e in links])
        self.assertEqual(bars[0], bars[1])

    def test_new_styles_are_scoped_responsive_and_accessible(self):
        self.assertIn("assets/css/profile.css?v=7", self.html)
        self.assertIn("flex-wrap: wrap", self.css)
        self.assertIn("@media (max-width: 760px)", self.css)
        for gap, columns in [(48, 5), (24, 3), (12, 2)]:
            self.assertIn(f"calc((100% - {gap}px) / {columns})", self.css)
        self.assertIn("prefers-reduced-motion", self.css)
        self.assertIn(":focus-visible", self.css)
        self.assertIn("min-height: 40px", self.css)
        self.assertIn("object-fit: contain", self.css)
        self.assertNotIn("filter:", self.css)
        self.assertEqual(self.css.count("{"), self.css.count("}"))

    def test_existing_papers_and_video_links_remain(self):
        papers = [e for e in self.page.elements if e.attrs.get("class") == "paper"]
        self.assertEqual(len(papers), 8)
        venues = [e for e in self.page.elements if e.inside('class', 'paper') and e.attrs.get('class') == 'paper-venue']
        self.assertEqual(len(venues), len(papers))
        self.assertEqual(venues[0].attrs['data-published'], '2026-12-04')
        self.assertIn('assets/css/papers.css?v=3', self.html)
        self.assertIn('assets/js/papers.js?v=4', self.html)
        css = (ROOT / 'assets/css/papers.css').read_text()
        self.assertIn('@media (prefers-reduced-motion: no-preference)', css)
        self.assertIn('.paper-new::before', css)
        self.assertIn('href="focus/"', self.html)
        self.assertNotIn("Coded Aperture", self.html)

    def test_local_links_and_ids(self):
        ids = [e.attrs["id"] for e in self.page.elements if "id" in e.attrs]
        self.assertEqual(len(ids), len(set(ids)))
        for element in self.page.elements:
            for attr in ["src", "href"]:
                value = element.attrs.get(attr, "")
                if not value or value.startswith(("https:", "http:", "mailto:", "#")):
                    continue
                self.assertTrue((ROOT / value.split("?", 1)[0]).exists(), value)


if __name__ == "__main__":
    unittest.main()
