import type { Block, Doc, DocStyles, DocStylesInForce } from "./types";

export type StyleKey = keyof DocStyles;
export type StyleProperty = "size" | "spaceBefore" | "spaceAfter" | "lineHeight" | "indentLeft" | "indentRight";

const heading = (size: number) => ({ size, spaceBefore: 12, spaceAfter: 6, lineHeight: 1.079 });

/** The default size of a document that has no `defaultSize`, in points. */
export const DEFAULT_SIZE = 11;

/**
 * The sizes and spacing of a document that does not say: last-word's own table, and the
 * only place in this package these numbers stand. tests/fixtures/doc-styles.json, generated
 * from last-word-js, fails the suite when one moves.
 *
 * In points; `lineHeight` is a multiple. A null size is the document's `defaultSize`, and a
 * null space or line is the `paragraph`'s. A list's `indentLeft` is the first level's; each
 * level below adds as much again. No block is set in `title`: the file only defines it.
 */
export const DOC_STYLE_DEFAULTS: Readonly<Record<StyleKey, Readonly<Partial<Record<StyleProperty, number | null>>>>> = {
  title: { size: 28, spaceBefore: 0, spaceAfter: 12, lineHeight: 1.079 },
  heading1: heading(18),
  heading2: heading(16),
  heading3: heading(14),
  heading4: heading(13),
  heading5: heading(12),
  heading6: heading(11),
  paragraph: { spaceBefore: 0, spaceAfter: 8, lineHeight: 1.079 },
  list: { size: null, spaceBefore: 0, spaceAfter: 0, lineHeight: null, indentLeft: 36 },
  quote: { size: null, spaceBefore: null, spaceAfter: null, lineHeight: null, indentLeft: 36, indentRight: 0 },
  codeBlock: { size: 10, spaceBefore: 0, spaceAfter: 0, lineHeight: 1, indentLeft: 0, indentRight: 0 },
  inlineCode: { size: 10 },
  footnote: { size: 10, spaceBefore: 0, spaceAfter: 0, lineHeight: 1 },
};

/** The least and the most each property may be. A value outside is ignored, as a writer refuses it. */
export const DOC_STYLE_LIMITS: Readonly<Record<StyleProperty, readonly [number, number]>> = {
  size: [1, 1638],
  spaceBefore: [0, 1584],
  spaceAfter: [0, 1584],
  lineHeight: [0.06, 132],
  indentLeft: [0, 1584],
  indentRight: [0, 1584],
};

/** The furthest a list indents, in points, and its deepest level (0-based): the file defines no more. */
const MAX_INDENT = 1584;
const MAX_LIST_LEVEL = 5;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const own = (v: unknown, key: string): unknown => (isObject(v) && Object.prototype.hasOwnProperty.call(v, key) ? v[key] : undefined);

function allowed(property: StyleProperty, value: unknown): value is number {
  const [least, most] = DOC_STYLE_LIMITS[property];
  return typeof value === "number" && value >= least && value <= most;
}

function bodySize(doc: Doc): number {
  const size = doc?.defaultSize;
  return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : DEFAULT_SIZE;
}

/**
 * Every size and space a document is written with: its `styles` over the defaults. What
 * last-word's `Agent.styles(doc)` answers.
 */
export function stylesInForce(doc: Doc): DocStylesInForce {
  const size = bodySize(doc);
  const said = (style: StyleKey, property: StyleProperty): number | null | undefined => {
    const value = own(own(doc?.styles, style), property);
    return allowed(property, value) ? value : DOC_STYLE_DEFAULTS[style][property];
  };
  const out: Record<string, Record<string, number>> = {};
  for (const style of Object.keys(DOC_STYLE_DEFAULTS) as StyleKey[]) {
    const values: Record<string, number> = {};
    for (const property of Object.keys(DOC_STYLE_DEFAULTS[style]) as StyleProperty[]) {
      values[property] = said(style, property) ?? (property === "size" ? size : said("paragraph", property)!);
    }
    out[style] = values;
  }
  return out as unknown as DocStylesInForce;
}

/** How many of a .docx's units one point (or one line) is: half-points, 240ths of a line, twips. */
const UNITS: Record<StyleProperty, number> = { size: 2, lineHeight: 240, spaceBefore: 20, spaceAfter: 20, indentLeft: 20, indentRight: 20 };

/** What one kind of text is set in. */
export interface TextLook {
  size: number;
  spaceBefore: number;
  spaceAfter: number;
  lineHeight: number;
  indentLeft: number;
  indentRight: number;
}

/** `stylesInForce()` as the file holds it, so what is drawn is what Word is told. */
export type DocLook = Record<Exclude<StyleKey, "title" | "inlineCode">, TextLook> & {
  inlineCode: { size: number };
  /** List items stand against each other: the list has no space of its own. */
  listTouches: boolean;
};

export function docLook(doc: Doc): DocLook {
  const styles = stylesInForce(doc);
  const body = bodySize(doc);
  const rounded = (property: StyleProperty, value: number) => Math.round(value * UNITS[property]) / UNITS[property];
  const out: Record<string, unknown> = { listTouches: styles.list.spaceBefore === 0 && styles.list.spaceAfter === 0 };
  for (const [style, values] of Object.entries(styles)) {
    // A paragraph has no size in `styles`: it is the document's.
    const look: Record<string, number> = { size: rounded("size", body), indentLeft: 0, indentRight: 0 };
    for (const [property, value] of Object.entries(values)) look[property] = rounded(property as StyleProperty, value);
    out[style] = look;
  }
  return out as unknown as DocLook;
}

/** Where a list's text starts at a level (0-based), in points from the column. */
export function listIndent(look: DocLook, level: number): number {
  return Math.min(MAX_INDENT, look.list.indentLeft * (Math.min(level, MAX_LIST_LEVEL) + 1));
}

/**
 * The style of the paragraph a block starts or ends with, where it matters to its neighbour:
 * list items, and the lines of code, take no space against another of their own style (Word's
 * contextual spacing). Null for a block that writes no paragraph.
 */
export type EdgeStyle = "list" | "codeBlock" | "other" | null;

export interface Neighbours {
  /** What the paragraph before this block is set in. */
  before: EdgeStyle;
  after: EdgeStyle;
}

export const ALONE: Neighbours = { before: null, after: null };

function edge(block: Block | null | undefined, last: boolean): EdgeStyle {
  if (!block || typeof block !== "object") return null;
  switch (block.type) {
    case "list":
      return Array.isArray(block.items) && block.items.length > 0 ? "list" : null;
    case "code":
      return "codeBlock";
    case "quote": {
      const inner = Array.isArray(block.blocks) ? block.blocks : [];
      for (let i = 0; i < inner.length; i++) {
        const found = edge(inner[last ? inner.length - 1 - i : i], last);
        if (found) return found;
      }
      return "other";
    }
    default:
      return "other";
  }
}

/** Each block's neighbours. `outer` is what stands either side of the list of blocks itself. */
export function neighbours(blocks: readonly Block[], outer: Neighbours = ALONE): Neighbours[] {
  const out: Neighbours[] = blocks.map(() => ({ ...outer }));
  let before = outer.before;
  blocks.forEach((block, i) => {
    out[i]!.before = before;
    before = edge(block, true) ?? before;
  });
  let after = outer.after;
  for (let i = blocks.length - 1; i >= 0; i--) {
    out[i]!.after = after;
    after = edge(blocks[i], false) ?? after;
  }
  return out;
}
