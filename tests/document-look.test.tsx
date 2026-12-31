/**
 * What is drawn, in the measuring copy and on the pages alike: the sizes and spacing
 * last-word writes, unasked and from a document's `styles`.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DocViewer } from "../src";
import { carlitoFaces } from "../src/fonts";
import { lineBreakpoints, measure } from "../src/measure";
import type { Block, Doc, DocStyles } from "../src/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

const p = (text: string, more: object = {}): Block => ({ type: "paragraph", runs: [{ text }], ...more });
const li = (text: string, more: object = {}) => ({ runs: [{ text }], ...more });
const SINGLE = 1.17;
const UNASKED = (259 / 240) * SINGLE;

/** Draws the blocks and hands `check` the measuring copy, then the page: every fact must hold in both. */
function both(blocks: Block[], styles: DocStyles | undefined, check: (el: HTMLElement) => void, more: Partial<Doc> = {}): void {
  act(() => root.render(<DocViewer doc={{ blocks, ...(styles ? { styles } : {}), ...more }} />));
  check(host.querySelector<HTMLElement>("[data-lw-measure]")!);
  check(host.querySelector<HTMLElement>('[data-page="1"] [data-lw-sheet]')!);
}

/** The element whose own text starts with `text`: a paragraph's, heading's or code block's box. */
function box(el: HTMLElement, text: string): HTMLElement {
  const found = Array.from(el.querySelectorAll<HTMLElement>("[data-lw-kind] p, h1, h2, h3, h4, h5, h6, li > div > div, [data-lw-kind=code] > div")).find((x) =>
    (x.textContent ?? "").startsWith(text),
  );
  if (!found) throw new Error(`no box for ${text}`);
  return found;
}
const size = (b: HTMLElement) => b.style.fontSize;
const line = (b: HTMLElement) => Number(b.style.lineHeight);
/** The space above and below a box, in points. */
const space = (b: HTMLElement) => [parseFloat(b.parentElement!.style.paddingTop), parseFloat(b.parentElement!.style.paddingBottom)];
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

const everyKey: DocStyles = {
  title: { size: 30 },
  heading1: { size: 20, spaceBefore: 18, spaceAfter: 9, lineHeight: 1.2 },
  heading2: { size: 15.5 },
  heading3: { spaceBefore: 0 },
  heading4: { spaceAfter: 3 },
  heading5: { lineHeight: 1.5 },
  heading6: { size: 10 },
  paragraph: { spaceBefore: 1, spaceAfter: 6, lineHeight: 1.15 },
  list: { size: 10.5, spaceBefore: 1.5, spaceAfter: 3, lineHeight: 1.3, indentLeft: 18 },
  quote: { size: 12, spaceBefore: 4, spaceAfter: 5, lineHeight: 1.4, indentLeft: 24, indentRight: 20 },
  codeBlock: { size: 9, spaceBefore: 6, spaceAfter: 7, lineHeight: 1.1, indentLeft: 12, indentRight: 5 },
  inlineCode: { size: 9.5 },
  footnote: { size: 8, spaceBefore: 1, spaceAfter: 2, lineHeight: 1.05 },
};
const heading = (level: 1 | 2 | 3 | 4 | 5 | 6, more: object = {}): Block => ({ type: "heading", level, runs: [{ text: `Heading ${level}` }], ...more });
const headings = ([1, 2, 3, 4, 5, 6] as const).map((n) => heading(n));

describe("the default look", () => {
  it("sets heading 1 at 18pt", () => {
    both(headings, undefined, (el) => {
      expect(headings.map((_, i) => size(box(el, `Heading ${i + 1}`)))).toEqual(["18pt", "16pt", "14pt", "13pt", "12pt", "11pt"]);
      expect(space(box(el, "Heading 1"))).toEqual([12, 6]);
      near(line(box(el, "Heading 1")), UNASKED);
    });
  });

  it("sets inline code at 10pt wherever it stands, unless its run says otherwise", () => {
    const runs = [{ text: "a" }, { text: "code", code: true }, { text: "own", code: true, size: 14 }];
    both([{ type: "heading", level: 1, runs }, { type: "paragraph", runs }], undefined, (el) => {
      for (const b of Array.from(el.querySelectorAll("h1, p"))) {
        expect(Array.from(b.querySelectorAll("span")).map((s) => s.style.fontSize)).toEqual(["", "10pt", "14pt"]);
      }
    });
  });

  it("leaves no gap between list items, nested or in a list that follows, and a paragraph's below the last", () => {
    const blocks: Block[] = [
      { type: "list", items: [li("one", { children: [li("inner")] }), li("two")] },
      { type: "list", ordered: true, items: [li("three"), li("four")] },
      p("after"),
    ];
    both(blocks, undefined, (el) => {
      expect(["one", "inner", "two", "three", "four"].map((t) => space(box(el, t)))).toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [0, 8]]);
    });
  });

  it("gives a list item that says a space that space, and its style's on the other side", () => {
    both([{ type: "list", items: [li("one", { spaceBefore: 2 }), li("two", { spaceAfter: 3 }), li("three"), li("four")] }], undefined, (el) => {
      expect(["one", "two", "three", "four"].map((t) => space(box(el, t)))).toEqual([[2, 8], [0, 3], [0, 0], [0, 8]]);
    });
  });

  it("sets a footnote's text at single spacing, and a list in it as any list", () => {
    const footnote = { blocks: [p("note"), { type: "list", items: [li("item")] } as Block] };
    act(() => root.render(<DocViewer doc={{ blocks: [{ type: "paragraph", runs: [{ text: "x" }, { text: "", footnote }] }] }} />));
    const note = host.querySelector<HTMLElement>("[data-lw-measure] [data-footnote]")!;
    expect(size(box(note, "note"))).toBe("10pt");
    near(line(box(note, "note")), SINGLE);
    expect(size(box(note, "item"))).toBe("11pt");
  });

  it("applies the quote style to the quote's own paragraphs, as the file does, and to nothing else in it", () => {
    const table: Block = { type: "table", rows: [{ cells: [{ blocks: [p("cell")] }] }] };
    const blocks: Block[] = [
      { type: "quote", blocks: [p("quoted"), p("moved", { indentLeft: 10 }), { type: "list", items: [li("item")] }, heading(2), table, { type: "quote", blocks: [p("deeper")] }] },
    ];
    both(blocks, { quote: { size: 13 } }, (el) => {
      expect([box(el, "quoted").style.marginLeft, box(el, "moved").style.marginLeft, box(el, "deeper").style.marginLeft]).toEqual(["36pt", "10pt", "36pt"]);
      expect([box(el, "quoted").style.fontStyle, size(box(el, "quoted")), box(el, "quoted").style.color]).toEqual(["italic", "13pt", "rgb(89, 89, 89)"]);
      expect([size(box(el, "item")), size(box(el, "cell")), size(box(el, "Heading 2"))]).toEqual(["11pt", "11pt", "16pt"]);
      const wrap = el.querySelector<HTMLElement>('[data-lw-kind="quote"]')!;
      expect([wrap.style.marginLeft, wrap.style.fontStyle]).toEqual(["", ""]);
    });
  });

  it("asks for the italic face only for a quote's own paragraphs", () => {
    const list: Block = { type: "list", items: [li("item")] };
    expect(carlitoFaces({ blocks: [{ type: "quote", blocks: [list] }] })).toEqual(['400 normal 16px "LW Carlito"']);
    expect(carlitoFaces({ blocks: [{ type: "quote", blocks: [p("x")] }] })).toEqual(['400 italic 16px "LW Carlito"']);
  });

  it("draws a rule under an empty line of body text, and a one-line band at the body's line height", () => {
    act(() => root.render(<DocViewer doc={{ blocks: [{ type: "hr" }], page: { header: { left: "H" } } }} />));
    for (const el of Array.from(host.querySelectorAll<HTMLElement>('[data-lw-kind="hr"]'))) {
      near(parseFloat((el.firstElementChild as HTMLElement).style.height), Math.round((11 * UNASKED + 1.75) * 1000) / 1000);
    }
    const band = host.querySelector<HTMLElement>('[data-page="1"] [data-lw-band="header"] > *')!;
    near(Number(band.style.lineHeight), UNASKED);
  });

  it("takes a list item's own indent, and indents no further than six levels", () => {
    const nest = (n: number): object => li(`level ${n}`, n < 8 ? { children: [nest(n + 1)] } : {});
    both([{ type: "list", items: [li("own", { indentLeft: 50, children: [li("child")] }), nest(1) as never] }], undefined, (el) => {
      // The offset of a box from the column: every margin and padding between them.
      const left = (b: HTMLElement) => {
        let sum = 0;
        for (let x: HTMLElement | null = b; x && x !== el; x = x.parentElement) sum += (parseFloat(x.style.marginLeft) || 0) + (parseFloat(x.style.paddingLeft) || 0);
        return sum;
      };
      expect(left(box(el, "own"))).toBe(50);
      expect(left(box(el, "child"))).toBe(72);
      expect([1, 2, 6, 7, 8].map((n) => left(box(el, `level ${n}`)))).toEqual([36, 72, 216, 216, 216]);
    });
  });
});

describe("formatting a style turns on and a run turns off", () => {
  const off = { bold: false, italic: false, underline: false };
  const span = (el: HTMLElement, text: string) => Array.from(el.querySelectorAll<HTMLElement>("span")).find((s) => s.textContent === text)!;

  it("draws bold, italic and underline set to false as plain", () => {
    const blocks: Block[] = [
      { type: "heading", level: 2, runs: [{ text: "heavy" }, { text: "light", ...off }] },
      { type: "quote", blocks: [{ type: "paragraph", runs: [{ text: "slanted" }, { text: "upright", ...off }] }] },
      { type: "paragraph", runs: [{ text: "linked", link: "https://example.com/" }, { text: "bare", link: "https://example.com/", ...off }, { text: "struck", link: "https://example.com/", strike: true, ...off }] },
    ];
    both(blocks, undefined, (el) => {
      expect([span(el, "heavy").style.fontWeight, span(el, "light").style.fontWeight]).toEqual(["", "400"]);
      expect([span(el, "slanted").style.fontStyle, span(el, "upright").style.fontStyle]).toEqual(["", "normal"]);
      expect(["linked", "bare", "struck"].map((t) => span(el, t).querySelector("a")!.style.textDecoration)).toEqual(["underline", "none", "none"]);
      expect(span(el, "struck").style.textDecoration).toBe("line-through");
    });
  });

  it("makes a header row's own paragraphs and headings bold, unless a run says not, and nothing deeper", () => {
    const runs = [{ text: "head" }, { text: "plain", bold: false }];
    const cell: Block[] = [{ type: "paragraph", runs }, { type: "list", items: [li("item")] }, { type: "quote", blocks: [p("quoted")] }];
    both([{ type: "table", rows: [{ header: true, cells: [{ blocks: cell }] }] }], undefined, (el) => {
      expect(["head", "plain", "item", "quoted"].map((t) => span(el, t).style.fontWeight)).toEqual(["700", "400", "", ""]);
    });
  });

  it("asks for the faces it then draws", () => {
    const only = (block: Block) => carlitoFaces({ blocks: [block] });
    const regular = ['400 normal 16px "LW Carlito"'];
    expect(only({ type: "heading", level: 1, runs: [{ text: "x", bold: false }] })).toEqual(regular);
    expect(only({ type: "quote", blocks: [{ type: "paragraph", runs: [{ text: "x", italic: false }] }] })).toEqual(regular);
    expect(only({ type: "table", rows: [{ header: true, cells: [{ blocks: [{ type: "list", items: [li("x")] }] }] }] })).toEqual(regular);
  });

  it("keeps a heading with the next block unless it says not", () => {
    const measured = (more: object) => {
      const blocks = [heading(1, more), p("next")];
      act(() => root.render(<DocViewer doc={{ blocks }} />));
      return measure(host.querySelector<HTMLElement>("[data-lw-measure]")!, blocks).items[0];
    };
    expect(measured({})).toMatchObject({ keepNext: true });
    expect(measured({ keepNext: false })).not.toHaveProperty("keepNext");
  });
});

describe("a document's `styles`", () => {
  it("sets every heading", () => {
    both(headings, everyKey, (el) => {
      const b = headings.map((_, i) => box(el, `Heading ${i + 1}`));
      expect(b.map(size)).toEqual(["20pt", "15.5pt", "14pt", "13pt", "12pt", "10pt"]);
      expect(b.map(space)).toEqual([[18, 9], [12, 6], [0, 6], [12, 3], [12, 6], [12, 6]]);
      [1.2, 259 / 240, 259 / 240, 259 / 240, 1.5, 259 / 240].forEach((m, i) => near(line(b[i]!), m * SINGLE));
    });
  });

  it("sets paragraphs, in cells and bands too, and the space round a picture, a chart and a rule", () => {
    const blocks: Block[] = [
      p("body"),
      { type: "table", rows: [{ cells: [{ blocks: [p("cell")] }] }] },
      { type: "image", src: "", widthPx: 10, heightPx: 10 },
      { type: "chart", option: {}, widthPx: 100, heightPx: 50 },
      { type: "hr" },
    ];
    both(blocks, everyKey, (el) => {
      for (const t of ["body", "cell", "band"]) {
        expect([size(box(el, t)), ...space(box(el, t))]).toEqual(["11pt", 1, 6]);
        near(line(box(el, t)), 1.15 * SINGLE);
      }
      for (const kind of ["image", "chart", "hr"]) {
        const s = el.querySelector<HTMLElement>(`[data-lw-kind="${kind}"]`)!.style;
        expect([kind, s.paddingTop, s.paddingBottom]).toEqual([kind, "1pt", "6pt"]);
      }
    }, { page: { header: { blocks: [p("band")] } } });
  });

  it("sets lists: size, space, line and the step of each level", () => {
    both([{ type: "list", items: [li("one", { children: [li("inner")] }), li("two")] }], everyKey, (el) => {
      for (const t of ["one", "inner", "two"]) {
        expect([size(box(el, t)), ...space(box(el, t))]).toEqual(["10.5pt", 1.5, 3]);
        near(line(box(el, t)), 1.3 * SINGLE);
      }
      expect(Array.from(el.querySelectorAll("ul")).map((u) => [u.style.paddingLeft, u.style.fontSize])).toEqual([["18pt", "10.5pt"], ["18pt", "10.5pt"]]);
    });
  });

  it("sets quotes, code and inline code", () => {
    const code = (text: string): Block => ({ type: "code", text });
    both([{ type: "quote", blocks: [p("quoted")] }, code("first"), code("second"), { type: "paragraph", runs: [{ text: "x", code: true }] }], everyKey, (el) => {
      const q = box(el, "quoted");
      expect([size(q), q.style.marginLeft, q.style.marginRight, ...space(q)]).toEqual(["12pt", "24pt", "20pt", 4, 5]);
      near(line(q), 1.4 * SINGLE);
      const c = box(el, "first");
      expect([size(c), c.style.marginLeft, c.style.marginRight]).toEqual(["9pt", "12pt", "5pt"]);
      near(line(c), 1.1 * SINGLE);
      // Two blocks of code that touch are one run of the style, whose space is only round the outside.
      expect([space(c), space(box(el, "second"))]).toEqual([[6, 0], [0, 7]]);
      expect(box(el, "x").querySelector("span")!.style.fontSize).toBe("9.5pt");
    });
  });

  it("sets footnotes, at the foot of the page and where they are measured", () => {
    const footnote = { blocks: [p("note")] };
    act(() => root.render(<DocViewer doc={{ styles: everyKey, blocks: [{ type: "paragraph", runs: [{ text: "x" }, { text: "", footnote }] }] }} />));
    const note = box(host.querySelector<HTMLElement>("[data-lw-measure] [data-footnote]")!, "note");
    expect([size(note), ...space(note)]).toEqual(["8pt", 1, 2]);
    near(line(note), 1.05 * SINGLE);
    expect(host.querySelector<HTMLElement>("[data-footnote] sup")!.style.fontSize).toBe("5.2pt");
  });

  it("loses to what a block or a run says itself", () => {
    const own = { spaceBefore: 0, spaceAfter: 2, lineHeight: 2, indentLeft: 7, indentRight: 8 };
    const runs = [{ text: "x", size: 33 }];
    const blocks: Block[] = [
      { type: "heading", level: 1, runs, ...own },
      { type: "paragraph", runs, ...own },
      { type: "quote", blocks: [{ type: "paragraph", runs, ...own }] },
      { type: "list", items: [{ runs, ...own }] },
      { type: "code", text: "styled" },
    ];
    both(blocks, everyKey, (el) => {
      const boxes = Array.from(el.querySelectorAll<HTMLElement>("h1, p, li > div > div"));
      expect(boxes).toHaveLength(4);
      expect(size(box(el, "styled"))).toBe("9pt"); // the styles are in force where nothing says otherwise
      for (const b of boxes) {
        expect(space(b)).toEqual([0, 2]);
        near(line(b), 2 * SINGLE);
        expect(b.style.marginRight).toBe("8pt");
        expect(b.querySelector("span")!.style.fontSize).toBe("33pt");
      }
    });
  });

  it("wins over a line height of zero or less, which the writers do not write", () => {
    both([p("zero", { lineHeight: 0 }), p("minus", { lineHeight: -1 })], { paragraph: { lineHeight: 1.5 } }, (el) => {
      near(line(box(el, "zero")), 1.5 * SINGLE);
      near(line(box(el, "minus")), 1.5 * SINGLE);
    });
  });

  it("draws the default for a value out of range, and keeps the rest", () => {
    const styles = { heading1: { size: 0, spaceAfter: 9 }, paragraph: { size: 40, spaceAfter: -1 }, nope: { size: 3 } } as unknown as DocStyles;
    both([heading(1), p("body")], styles, (el) => {
      expect([size(box(el, "Heading 1")), ...space(box(el, "Heading 1"))]).toEqual(["18pt", 12, 9]);
      expect([size(box(el, "body")), ...space(box(el, "body"))]).toEqual(["11pt", 0, 8]);
    });
  });

  it("measures exactly what it draws", () => {
    const blocks: Block[] = [
      ...headings,
      p("body"),
      { type: "list", items: [li("a", { children: [li("b")] })] },
      { type: "list", items: [li("c")] },
      { type: "quote", blocks: [p("q"), { type: "code", text: "x\ny" }] },
      { type: "code", text: "z" },
      { type: "hr" },
    ];
    act(() => root.render(<DocViewer doc={{ blocks, styles: everyKey }} />));
    blocks.forEach((_, i) => {
      const measured = host.querySelector(`[data-lw-measure-block="${i}"]`)!.innerHTML;
      expect(host.querySelector(`[data-page] [data-block="b${i}"]`)!.innerHTML).toBe(measured);
    });
    expect(host.querySelector('[data-lw-measure-block="1"]')!.innerHTML).toContain("font-size: 15.5pt");
  });
});

describe("where a page may cut text", () => {
  // The rects a browser gives: as tall as the font (18px), whatever the line height.
  const cuts = (lineHeight: string, tops: number[]): number[] => {
    host.innerHTML = `<div style="line-height: ${lineHeight}">text</div>`;
    const el = host.firstElementChild as HTMLElement;
    el.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
    const proto = Range.prototype as unknown as { getClientRects?: () => DOMRect[] };
    const was = proto.getClientRects;
    proto.getClientRects = () => tops.map((top) => ({ top, bottom: top + 18, height: 18 }) as DOMRect);
    try {
      return lineBreakpoints(el);
    } finally {
      if (was) proto.getClientRects = was;
      else delete proto.getClientRects;
    }
  };

  it("is the bottom of each line's text but the last", () => {
    expect(cuts("20px", [1, 21, 41])).toEqual([19, 39]);
  });

  it("is between two lines closer than the font is tall", () => {
    expect(cuts("15px", [-2, 13, 28])).toEqual([15, 30]);
    expect(cuts("16px", [-1, 15, 31])).toEqual([16, 32]);
  });

  it("is nowhere in a line of text at two heights", () => {
    expect(cuts("20px", [1, 6, 30])).toEqual([24]);
  });
});
