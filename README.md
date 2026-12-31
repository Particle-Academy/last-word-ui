# @particle-academy/last-word-ui

A read-only, **paged** React viewer for a [last-word](https://github.com/Particle-Academy/last-word-js)
`Doc`, drawn as the pages it prints on. Each page sits at its paper size, breaks
fall where the content runs out, the header and footer sit at Word's distances
with live page numbers, and footnotes sit at the foot of the page that holds
their mark. In a narrow preview panel it scales the whole page down and never
reflows the text.

> **Pre-1.0:** breaking changes land in MINOR releases. Read the
> [CHANGELOG](./CHANGELOG.md) entry before taking one.

<!-- fancy-agents-note:start -->
> **For agents.** This package is listed on the Fancy MCP catalog server at
> `https://ui.particle.academy/mcp` (streamable HTTP, no API key; MCP id `fancy-ui`),
> with install commands and docs, alongside the rest of the kit. How an agent
> installs and uses this package is in [AGENTS.md](https://github.com/Particle-Academy/last-word-ui/blob/main/AGENTS.md).
<!-- fancy-agents-note:end -->

## Install

```bash
npm install @particle-academy/last-word-ui @particle-academy/react-fancy react react-dom
```

## Use

```tsx
import { DocViewer } from "@particle-academy/last-word-ui";

<DocViewer doc={doc} />;
```

`doc` is last-word JSON: what `new DocxReader().read(bytes)` returns in
`@particle-academy/last-word`, or the same JSON from the PHP or Python
packages, sent over the wire. This package does not read `.docx` bytes itself,
so last-word is not a dependency. Read on the server, or with last-word-js:

```tsx
import { DocxReader } from "@particle-academy/last-word";
import { DocViewer, docFromReader } from "@particle-academy/last-word-ui";

const doc = docFromReader(new DocxReader().read(bytes)); // or a JSON string
<DocViewer doc={doc} onLayout={({ pages }) => setPageCount(pages)} />;
```

Render the object you were given. Footnote numbering is keyed by run identity,
so a deep clone between numbering and render would lose the marks.

### Props

| prop | type | default | |
|---|---|---|---|
| `doc` | `Doc` | (required) | last-word JSON |
| `fit` | `"width" \| "none"` | `"width"` | scale pages down to the viewer's width |
| `scale` | `number` | | a fixed scale; overrides `fit` |
| `maxScale` | `number` | `1` | the most `fit` will enlarge a page |
| `gap` | `number` | `16` | px between pages |
| `filename` | `string` | `""` | what a `{filename}` band field shows |
| `now` | `Date \| string` | first render | the moment `{date}` / `{time}` show; an ISO string is fine |
| `onLayout` | `(l) => void` | | `{ pages, pageWidth, pageHeight, scale, font }`, JSON; see *Fonts* |
| `injectStyles` | `boolean` | `true` | see *Styles* |
| `renderChart` | `(chart) => ReactNode \| undefined` | | draws a chart block instead of the default; see *Charts* |
| `renderField` | `(field) => ReactNode \| undefined` | | fills a signing field's box (`signatureField`, `initialsField`, `dateSignedField`) with your own control, e.g. a signing ceremony's field |
| `id`, `className`, `style` | | | on the root |

### Charts

A chart block (last-word's native Word charts: column, bar, line, pie) is drawn
by `EChart` from `@particle-academy/fancy-echarts`, an optional peer, at the
block's size inside the page. Install it to draw charts:

```bash
npm install @particle-academy/fancy-echarts echarts
```

It is loaded on first use, in the browser only, so a document with no charts
never loads a charting engine and server rendering draws the empty, sized box.
The sheet is white paper in every colour scheme, so the chart is drawn in a
light theme with a transparent background, as SVG (sharp at any scale and in
print), with animation off. `pageChartOption(option)` is that option, and the
block's own keys win.

Without fancy-echarts, each chart is a sized, labelled placeholder, so the
page breaks where it would with the chart, and a development warning says so.

`renderChart` replaces the default for any chart: it gets
`{ block, option, width, height, title }` (size in CSS px at 100%) and returns
what to draw at exactly that size, or `undefined` to leave that chart to the
default. Chart blocks carry `data-lw-chart`; a placeholder carries
`data-lw-chart-placeholder`.

### Sizes and spacing: `doc.styles`

A document that says nothing about its look draws in last-word's defaults. An
optional `styles` object on the document sets them once for each kind of text:

```ts
const doc = {
  styles: { heading1: { size: 20 }, paragraph: { spaceAfter: 6 }, list: { indentLeft: 18 } },
  blocks: [/* ... */],
};
```

| style | size | before | after | line | indent |
|---|---|---|---|---|---|
| `heading1` to `heading6` | 18, 16, 14, 13, 12, 11 | 12 | 6 | 1.079 | |
| `paragraph` | the document's `defaultSize` (11) | 0 | 8 | 1.079 | |
| `list` | `defaultSize` | 0 | 0 | the paragraph's | `indentLeft` 36, per level |
| `quote` | `defaultSize` | the paragraph's | the paragraph's | the paragraph's | `indentLeft` 36, `indentRight` 0 |
| `codeBlock` | 10 | 0 | 0 | 1 | `indentLeft` 0, `indentRight` 0 |
| `inlineCode` | 10 | | | | |
| `footnote` | 10 | 0 | 0 | 1 | |

The keys are `size`, `spaceBefore`, `spaceAfter`, `lineHeight`, `indentLeft` and
`indentRight`: points, and a multiple for `lineHeight`. What a block or a run says
itself wins over `styles`, and `styles` wins over the defaults; `bold`, `italic`,
`underline` or `keepNext` set to `false` turns off what a style turns on. A name or a value
last-word refuses (a size of 0, a string) is ignored and the default is drawn.
`title` is accepted and draws nothing: no block is set in it.

While `list` has no space of its own, its items touch and the list as a whole has
the paragraph's space around it. `quote` applies to the quote's own paragraphs; a
list, a heading or a table inside a quote keeps its own style and place.

### Stable handles

The root carries `data-lw-viewer`. Each page carries `data-page` (1-based), each
block or fragment of a block carries `data-block` (`b0`, `b1`, ... in document
order), each footnote carries `data-footnote`, and the bands carry
`data-lw-band="header" | "footer"`, with `data-lw-band-variant="default" |
"first" | "even"` naming the band drawn. Table fragments carry `data-lw-rows`, plus
`data-lw-repeated-header` on continuation pages.

### Styles

The viewer renders its few CSS rules (react-fancy's `<table>` and `<hr>` take no
style prop) as a React 19 hoisted `<style>`. Under a CSP without
`'unsafe-inline'` styles, pass `injectStyles={false}` and import the same
rules instead:

```ts
import "@particle-academy/last-word-ui/styles.css";
```

`styles.css` also declares the bundled font (below) with URLs relative to
itself (`../fonts/*.ttf`), so the bundler that imports it emits the font files.
Allow them in `font-src` (`'self'` covers it when you serve them from your own
origin).

### Fonts: the same page count on every machine

Calibri, and text with no font named, draws in a **bundled Carlito** (family
`"LW Carlito"`, first in the stack). Carlito is metric-compatible with Calibri:
every printable ASCII and Latin-1 advance is identical in all four styles, so
lines break where Calibri's would. Because the font ships with the package, a
document paginates the same on a machine with Calibri, with Arial, or with
neither. last-word's `Agent::layout()` (PHP) measures with the same font's
metrics, and gives the same count when its version uses the same default sizes and
spacing (above). Where the two differ, `onLayout` is what this viewer drew.

- Kerning and ligatures are off, as they are in Word by default, so a line is
  exactly the sum of its advances.
- The viewer **waits for the font** before it measures: no pages are drawn and
  `onLayout` is not called until the faces the document uses have loaded (only
  those are fetched; a plain memo never downloads the italics). After
  `FONT_LOAD_TIMEOUT_MS` (3 s) it lays out without it.
- `onLayout` reports `font`: `"carlito"` (deterministic), `"fallback"` (the
  font could not load, so the count depends on this machine) or `"unused"` (no
  Calibri text). The root carries the same value as `data-lw-font`.
- Only Calibri and default text is deterministic. Any other font in the
  document draws in that font as installed, as before.
- With `injectStyles` (the default) the `@font-face` rules point at the files
  through `new URL("../fonts/...", import.meta.url)`, which Vite, webpack 5,
  Rollup and Parcel resolve to emitted assets. The CommonJS build has no
  `import.meta`, so there it reports `"fallback"`: import `styles.css` instead.

The four TTFs are Carlito 1.104 from
[googlefonts/carlito](https://github.com/googlefonts/carlito), shipped
unmodified under the SIL Open Font License 1.1 (`fonts/OFL.txt`, `fonts/NOTICE`).

## What it renders

- **Pages:** letter, legal and a4, portrait or landscape, with margins as the
  reader returns them. A missing side is the default of 72pt (the reader drops
  1-inch sides).
- **Breaks:** by content height, and at every `pageBreak`. Paragraphs,
  headings, lists, quotes and code split between lines, and paragraphs follow
  Word's widow and orphan rule. Tables split between rows, repeat their header
  rows on each continuation page, and never split inside a row span. Headings
  keep with the next block.
- **Header and footer:** at `page.margins.header` / `.footer` from the page
  edge (36pt when absent). They are either a left / centre / right band or
  blocks (a letterhead logo, address lines). A tall header pushes the body down,
  as in Word.
- **First-page and even-page bands** (last-word 0.16.0): page 1 draws
  `page.firstHeader` / `page.firstFooter` when present, even pages (2, 4, ...)
  `page.evenHeader` / `page.evenFooter`, and every other page the default.
  `{"blocks": []}` as a variant blanks that page's band. Each page's body is
  sized by the bands it actually draws, so a tall first-page letterhead moves
  only page 1's body down.
- **Fields in bands:** `{page}`, `{pages}`; `{section}` and `{sectionpages}`
  (a Doc is one section, so `1` and the page total); `{author}`
  (`doc.meta.author`); `{title}` (the top-level `doc.title`; there is no
  `meta.title`); `{filename}` (the `filename` prop); `{date}` and `{time}` in
  the browser's locale, or `{date:FORMAT}` / `{time:FORMAT}` with a Word
  picture (`d dd ddd dddd M MM MMM MMMM yy yyyy h hh H HH m mm s ss am/pm
  AM/PM`, text in single quotes literal, English names). Unknown values are
  empty. Names are lower-case and exact; anything else in braces stays
  literal. All of it is drawn as plain text. In the body every token stays
  literal text, as in the file.
- **Footnotes:** numbered 1, 2, 3 in document order and set at the foot of the
  mark's page, under a short rule. Their height comes off that page's body.
- **Content:** tables (widths, header rows, cell shading, borders, padding,
  vertical alignment, spans), paragraph alignment, shading, borders, indents
  and spacing, run styling (bold, italic, underline, strike, colour, highlight,
  size, font, small caps, letter spacing, inline code, links), headings,
  lists, quotes, code, images, charts (see *Charts*) and rules.

### Not yet (v0)

- A table **row** taller than a page is not split. It is placed alone and
  flagged with `data-lw-overflow`.
- A block with no line breaks that is taller than a page (a huge image) is cut
  at the page height, with `data-lw-forced`.
- A footnote taller than the room left does not continue onto the next page.
- Page `background` and the page `border` frame are not drawn.

## Security

A Doc is untrusted input, and this viewer renders it in your origin:

- Links render only for `http(s)`, `mailto`, `tel` and `#anchor` URLs.
- Images render only from embedded `data:image/...` URLs. A remote `src` is
  never requested.
- Colours reach CSS only as `#RRGGBB`.

## Lower-level API

`paginate(items, { pageHeight, footnoteSeparator })` is the pure page packer.
It takes heights in and returns page assignments, with no DOM. Use it with
`pageGeometry(doc)`, `pageMargins(doc)` (the one place margin defaults are
applied), `bodyBox()`, `numberFootnotes(doc)` and `substituteFields()` to lay
pages out elsewhere.

## License

MIT, except the fonts in `fonts/`: Carlito, SIL Open Font License 1.1, see
`fonts/OFL.txt` and `fonts/NOTICE`.
