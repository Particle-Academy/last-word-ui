# Contributing to @particle-academy/last-word-ui

Notes for anyone, human or agent, working ON this package's code. How to USE the
package is in [AGENTS.md](./AGENTS.md); what it is, is in [README.md](./README.md).
`CLAUDE.md` is a symlink to this file, so Claude Code reads these notes when it
works in this repo.

A read-only, paged React viewer for a last-word `Doc`. This file describes this
repo's code only; process rules live in the envelope's `RULES.md`.

## Develop

```bash
npm test        # vitest + jsdom
npm run lint    # tsc + eslint
npm run demo    # vite demo: a multi-page memo, wide and narrow
```

## Shape

```
DocViewer.tsx   renders a hidden measuring copy, measures it, paginates, draws pages
measure.ts      DOM rects -> PackItem[]       (the ONLY browser-dependent step)
paginate.ts     PackItem[] -> PageLayout[]    (pure; every pagination rule is a unit test)
render.tsx      block / run / table / band / footnote renderers (react-fancy primitives)
chart.tsx       chart blocks: the optional fancy-echarts peer (dynamic import), pageChartOption(), renderChart
geometry.ts     paper sizes, pageMargins() (THE place defaults live), bodyBox()
stretches.ts    runs of pages of one setup (pageBreak.page): their geometry, and what the packer is given
bands.ts        which header/footer each page draws (default / first / even), body box per page class
layout-notice.ts page settings set where they don't apply (a nested page, near-miss keys, sections), and the notice's words
revisions.ts    tracked-changes FAIL-SAFE: find `revision` keys, which runs are deleted text (unreadable = deleted)
fields.ts       band field tokens and the Word date-time picture formatter (pure)
footnotes.ts    numbering, keyed by Run identity
table-grid.ts   HTML-style spans -> grid columns, joinPrevious, header rows
doc-styles.ts   THE table of default sizes and spacing, `doc.styles` over it, and which neighbours touch
style.ts        pt helpers, CSS sanitising, typography()
fonts.ts        the bundled Carlito: faces, their sha256, @font-face CSS, carlitoFaces(doc)
font-urls.ts    new URL("../fonts/...", import.meta.url) for the injected @font-face
fonts/          (package root) Carlito 1.104 TTFs, UNMODIFIED, with OFL.txt and NOTICE
demo/agreement  the harness that records the viewer goldens for last-word's layout()
```

## Invariants

- **Measurement and pages must render identically.** Both sit under the same
  typography and the same `RenderCtx`. A style applied in one place and not the
  other moves every break. The measuring copy is offscreen at the text width,
  not scaled; the scale is a CSS transform on the drawn sheet only.
- **Pagination decisions belong in `paginate()`, never in the DOM layer.** If a
  rule needs a new input, add a field to `PackItem` and a test.
- **A split block is drawn whole and windowed** (`marginTop: -start`, fixed
  height, `overflow: hidden`). Breakpoints are line bottoms where no text
  crosses, so a window edge never cuts a line. The browser check for this
  counts text rects that straddle a window edge, and it must be zero.
- **Footnote marks are clamped into their block.** A superscript on line one
  measures above the block's top. Unclamped, it fell between fragments and the
  note vanished from every page (found in the browser, pinned in
  `paginate.test.ts`).
- **Body height is per page CLASS, not per document.** Page 1, even pages and
  the other odd pages can draw different bands (last-word 0.16.0), so
  `pageBodyBoxes()` derives one body box per class from the bands that class
  draws, and `paginate()` takes `firstPageHeight` / `evenPageHeight` beside
  `pageHeight` (`pageCapacity()`). Every packer rule works at the capacity of
  the page it is filling; a keep-with-next chain moves only if the NEXT
  page's capacity holds it. Band selection lives in `bands.ts` alone: the
  measuring copy measures every slot, the pages draw `pageBand()`.
- **A `pageBreak` carrying `page` starts a stretch.** Geometry, margins, bands and
  body boxes are per stretch; a block and a footnote measure at their stretch's width.
  `paginate()` keeps one list of items: the break carries the next stretch's heights,
  and a stretch's first page on an even number has its own class, `firstEven`.
  `{section}` counts stretches and `{sectionpages}` is the pages of this one. One scale
  serves every page, from the widest.
- **Field tokens are band-only and text-only.** `substituteFields` returns a
  string that renders as a React text node. Band fields come from one
  `docFields` object shared by the measuring copy and the pages.
- **Footnote numbering is keyed by Run identity.** Do not clone the Doc inside
  the viewer.
- **Doc content is untrusted.** Links go through `safeHref`, images render only
  from `data:image/...`, colours only as `#RRGGBB` (`hex()`), and font names go
  through `fontStack()`. Keep it that way for any new field.
- **Defaults mirror the writer**, so the preview matches Word's rendering of
  the same file. Every size, space, line height and indent of a kind of text is in
  ONE table, `DOC_STYLE_DEFAULTS` in `doc-styles.ts`, and a renderer takes it from
  `ctx.look`, never from a literal. `tests/fixtures/doc-styles.json` holds the table to
  last-word-js's; when last-word moves a value, regenerate it and follow:
  `node scripts/doc-styles-fixture.mjs <path to last-word-js>`. The rest (a header-row
  fill of `#E7E7E7`, cell padding of 3/5.4pt, 0.5pt single borders, a band at 9pt in
  `#6B7280`) lives in `style.ts` and `render.tsx`; COLOURS live in `document.colors.ts`.
- **A style belongs to a paragraph, as in the file.** `quote` sets only the quote's
  own paragraphs and `footnote` only the note's own; a table cell starts again from
  `paragraph`. List items, and code blocks, touch another of their style (Word's
  contextual spacing), so a block's space depends on its neighbours: `neighbours()`
  works that out once, and the measuring copy and the pages are given the same answer.
- **The document's colours are data; the chrome follows the theme.** A sheet is
  white paper in every app colour scheme, so nothing on it reads a `--fancy-*`
  token that flips in dark mode. Every colour literal in the TypeScript lives in
  `document.colors.ts` (a `*.colors.ts` file, which the kit keeps literal and the
  alignment dashboard's Design card excludes). The chrome (the notices, the
  "chart / image unavailable" boxes) reads `--fancy-*` tokens with the exact old
  colour as fallback. `tests/theme-tokens.test.tsx` fails on a new literal
  anywhere else; the hr rule's `#000000` in `styles.css` / `viewer-css.ts` is
  its one allowance, because CSS cannot import the module.
- `src/styles.css` and `src/viewer-css.ts` hold the same rules
  (`styles.test.ts` checks this), plus the `@font-face` rules in `styles.css`.
- **Calibri and default text is the bundled Carlito, and only that is
  deterministic.** `fontStack()` puts `"LW Carlito"` first for Calibri or no
  font; kerning and ligatures are off (`typography()`), so a line is the sum of
  its advances. The fonts ship byte-for-byte as upstream (`fonts.test.ts` pins
  each sha256): never subset, convert or re-hint them. `fonts/` sits at the
  package root so `../fonts/` is right from `src/` and `dist/`; tsup marks it
  external so `dist/` never carries a second, renamed copy.
- **Nothing is measured before the font loads.** `DocViewer` waits on
  `document.fonts.load()` for the faces `carlitoFaces(doc)` lists (timeout
  `FONT_LOAD_TIMEOUT_MS`) and reports `font` in `onLayout`. A layout in the
  fallback must never be reported as if it were the real one.
- **last-word's PHP `Agent::layout()` mirrors this package** (its
  `src/Layout/`: `BlockMeasurer` = render.tsx + measure.ts, `Packer` =
  paginate.ts). A change to a renderer's box model, a default, a measuring rule
  or the packer moves page counts there too. After any such change, re-run the
  harness (`demo/agreement.html`, `window.lwRender(doc)`), regenerate
  `tests/fixtures/viewer-agreement.json`, copy the same bytes to last-word and
  update both hashes; a disagreement is then a bug on one side, never a
  fixture to edit by hand.

## Types

`types.ts` declares the Doc locally as a structural SUPERSET of
`@particle-academy/last-word`'s. The JS package's `Page` lacks the bands, the
header/footer distances and footnotes. `tests/compat.test.tsx` assigns a real
last-word `Doc` to ours under `tsc`. It already caught an index signature on
`Page` that would have rejected every reader output. last-word is a
devDependency only.

## Traps

- On a machine with Calibri installed, removing the bundled font changes
  nothing measurable: Calibri 6.27 and Carlito 1.104 have the same advances
  and kerning is off. A check that "the font matters" has to simulate a
  machine WITHOUT Calibri (Segoe UI or Arial first), or it passes vacuously.
- A line box is NOT size x line-height rounded one way: measured in Chromium,
  9pt at the default spacing is a floor (969/64 px for 969.70) and 8pt a
  ceiling (862 for 861.95). No rounding rule tried reproduced all 245 measured
  cases, so last-word carries them as a measured table; re-measure if Blink's
  line layout changes.
- jsdom has no layout: every height is 0, so jsdom tests cover structure,
  styling and handles, and the packer tests cover breaks. Real breaks need the
  browser (`npm run demo`).
- fancy-echarts is an optional peer and is NOT installed here (it would bring
  echarts). `vitest.config.ts` stubs it to throw on load, as an app's Vite does
  for a missing optional peer, so the suite runs the absent path for real;
  `tests/chart.test.tsx` mocks it to check what `EChart` is given. The chart's
  box is drawn in the measuring copy too, never the chart (`ctx.measuring`).
  Keep `ChartBox` the same size on both sides, or every break moves.
- react-fancy's `Table` puts only `Table.Head`/`Table.Body` inside its
  `<table>`, so there is no `<colgroup>`. Column widths come from a zero-height
  sizer row (`data-lw-sizer`) plus `table-layout: fixed` in the viewer CSS.
