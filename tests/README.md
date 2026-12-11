# Homepage regression checks

Run with Node.js, from the repository root:

```sh
node tests/papers.test.cjs
node tests/focus-layout.test.cjs
```

The paper tests execute the exact `assets/js/papers.js` in a deterministic DOM/geometry harness. They cover normal scroll selection, the last-card page-end regression (including rounding and keyboard priority), and no-op behavior on other pages.

The FOCUS tests verify the centering CSS contract and three video selectors. They are structural checks, not rendered-browser layout or playback evidence.
