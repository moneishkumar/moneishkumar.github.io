# Homepage regression checks

Run from the repository root (Node.js for JavaScript tests, Python 3 for profile tests):

```sh
node tests/papers.test.cjs
node tests/focus-layout.test.cjs
python3 tests/profile.test.py
python3 tests/visitors.test.py
```

The paper tests execute the exact `assets/js/papers.js` in a deterministic DOM/geometry harness. They cover normal scroll selection, the last-card page-end regression (including rounding and keyboard priority), and no-op behavior on other pages.

The FOCUS tests verify the centering CSS contract and three video selectors. They are structural checks, not rendered-browser layout or playback evidence.

The profile tests check affiliation placement, three local logo assets, accessible resource links, responsive styling, and preservation of the Papers section.

The visitor tests validate the HTTPS MapMyVisitors 2D map embed, placement after Affiliations, responsive auto-sizing and removal of the paragraph requested by the owner. They never execute the tracker or read visitor data; live widget rendering and dashboard visibility require a separate check.
