# Homepage regression checks

Run from the repository root (Node.js for JavaScript tests, Python 3 for profile tests):

```sh
node tests/papers.test.cjs
node tests/focus-layout.test.cjs
python3 tests/profile.test.py
```

The paper tests execute the exact `assets/js/papers.js` in a deterministic DOM/geometry harness. They cover normal scroll selection, the last-card page-end regression (including rounding and keyboard priority), and no-op behavior on other pages.

The FOCUS tests verify the centering CSS contract and three video selectors. They are structural checks, not rendered-browser layout or playback evidence.

The profile tests check affiliation placement, three local logo assets, accessible resource links, responsive styling, and preservation of the Papers section.
