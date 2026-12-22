import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocViewer, OFFICE_PALETTE } from "../src";
import * as DOC from "../src/document.colors";
import type { ChartBlock, Doc } from "../src/types";

/**
 * Two kinds of colour live here, and only one of them is the app's.
 *
 * The CHROME around the document (the notices, the "chart / image unavailable"
 * placeholders) follows the kit's theme: it reads `--fancy-*` tokens, each
 * falling back to the exact colour it painted, so a host that sets nothing sees
 * nothing change.
 *
 * The DOCUMENT is not the app's. A sheet is white paper in every app colour
 * scheme, and its colours are the writer's defaults so the preview matches Word.
 * Those are data, and they live in one place, `src/document.colors.ts`, which the
 * alignment dashboard's Design card excludes (`*.colors.ts`) for that reason.
 *
 * The scan is the Design card's (`.ai/tools/alignment-dashboard/collect.mjs`,
 * `scanColours`): Tailwind palette colour classes, hex colours, and literal
 * `color="<hue>"` props, with `var(--fancy-x, fallback)` counted as a token.
 */
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const CLASS_RE = new RegExp(
  `(?<![\\w-])(?:[a-z-]+:)*(?:bg|text|border(?:-[trblxy])?|ring(?:-offset)?|outline|divide|from|via|to|fill|stroke|shadow|accent|caret|decoration|placeholder)-(?:${PALETTE})-(?:50|[1-9]00|950)(?:\\/\\d{1,3})?(?![\\w-])`,
  "g",
);
const HEX_RE = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w])/g;
const COLOR_PROP_RE = /\bcolor=["']([a-z]+)["']/g;

function literalsIn(source: string): string[] {
  const text = source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1")
    .replace(/var\(\s*(--fancy-[a-z0-9-]+)\s*,[^)]*\)/g, "var($1)");
  const props = [...text.matchAll(COLOR_PROP_RE)].filter((m) => PALETTE.split("|").includes(m[1] as string)).map((m) => m[0]);
  return [...(text.match(CLASS_RE) ?? []), ...(text.match(HEX_RE) ?? []), ...props];
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(path) && !/\.(test|spec)\.tsx?$/.test(path) && !/\.d\.ts$/.test(path) && !/\.colors\.ts$/.test(path) ? [path] : [];
  });
}

/**
 * Literals the scan still sees, as "src/file: literal", each with its reason.
 * A stale entry fails too, so an allowance nobody needs is removed.
 */
const ALLOWED: string[] = [
  // The document's horizontal rule, Word's "auto" black on white paper. A CSS
  // file (the CSP-strict route) cannot import document.colors.ts, and
  // viewer-css.ts is kept byte-identical to it (styles.test.ts).
  "src/styles.css: #000000",
  "src/viewer-css.ts: #000000",
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function render(el: React.ReactElement): Promise<HTMLElement> {
  act(() => root.render(el));
  for (let i = 0; i < 10; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  return host;
}

describe("theme tokens", () => {
  it("the scan sees a class, a hex and a hue prop, and passes a token", () => {
    expect(literalsIn(`<Callout color="amber" className="bg-zinc-50" style={{ color: "#fff" }} />`)).toEqual([
      "bg-zinc-50",
      "#fff",
      'color="amber"',
    ]);
    expect(literalsIn(`color: "var(--fancy-text-muted, #6B7280)" color="warning"`)).toEqual([]);
  });

  it("no source file outside document.colors.ts paints a fixed colour", () => {
    const pkg = join(__dirname, "..");
    const found = sourceFiles(join(pkg, "src")).flatMap((file) =>
      literalsIn(readFileSync(file, "utf8")).map((hit) => `${relative(pkg, file).replaceAll("\\", "/")}: ${hit}`),
    );
    expect(found.filter((x) => !ALLOWED.includes(x))).toEqual([]);
    expect(ALLOWED.filter((x) => !found.includes(x))).toEqual([]);
  });

  it("the document keeps the writer's colours, unchanged", () => {
    expect(DOC.PAPER).toBe("#FFFFFF");
    expect(DOC.INK).toBe("#000000");
    expect(DOC.HEADER_FILL).toBe("#E7E7E7");
    expect(DOC.CODE_FILL).toBe("#F2F2F2");
    expect(DOC.LINK_COLOR).toBe("#0563C1");
    expect(DOC.QUOTE_COLOR).toBe("#595959");
    expect(DOC.BAND_COLOR).toBe("#6B7280");
    expect(DOC.SIGN_LABEL_COLOR).toBe("#6B7280");
    expect(DOC.SIGN_RULE_COLOR).toBe("#333333");
    expect(OFFICE_PALETTE).toEqual(["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47", "#264478", "#9E480E"]);
  });

  it("the notices are react-fancy's warning intent, which paints what amber did", async () => {
    const doc = { blocks: [{ type: "pageBreak", page: {} }, { type: "quote", blocks: [{ type: "pageBreak", page: { orientation: "landscape" } }] }] } as unknown as Doc;
    const el = await render(<DocViewer doc={doc} />);
    const callout = el.querySelector("[data-lw-layout-notice] [data-react-fancy-callout]");
    expect(callout).not.toBeNull();
    const cls = callout!.className;
    expect(cls).toContain("--fancy-p-warning-500,var(--color-amber-500)");
    expect(cls).not.toMatch(/(^|\s)(dark:)?(bg|text|border)-amber-/);
  });

  it("the chart placeholder reads theme tokens with its exact old colours as fallbacks", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const chart: ChartBlock = { type: "chart", widthPx: 400, heightPx: 240, option: { title: { text: "Revenue" } } };
    const el = await render(<DocViewer doc={{ blocks: [chart] }} />);
    // The placeholder waits for the optional chart import to fail; a busy machine needs longer.
    const find = () => el.querySelector<HTMLElement>('[data-page="1"] [data-lw-chart-placeholder]');
    for (let i = 0; i < 200 && !find(); i++) await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
    const ph = find();
    expect(ph).not.toBeNull();
    const style = ph!.getAttribute("style") ?? "";
    expect(style).toContain("var(--fancy-border-strong, #9CA3AF)");
    expect(style).toContain("var(--fancy-text-muted, #6B7280)");
  });

  it("the missing-image box reads the same tokens", async () => {
    const doc = { blocks: [{ type: "image", src: "https://example.com/x.png", widthPx: 100, heightPx: 50, alt: "Logo" }] } as unknown as Doc;
    const el = await render(<DocViewer doc={doc} />);
    const box = el.querySelector<HTMLElement>('[data-page="1"] [data-lw-image-missing]');
    expect(box).not.toBeNull();
    const style = box!.getAttribute("style") ?? "";
    expect(style).toContain("var(--fancy-border-strong, #9CA3AF)");
    expect(style).toContain("var(--fancy-text-muted, #6B7280)");
  });
});
