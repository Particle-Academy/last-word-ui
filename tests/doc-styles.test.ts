import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOC_STYLE_DEFAULTS, DOC_STYLE_LIMITS, docLook, stylesInForce } from "../src/doc-styles";
import type { Doc } from "../src/types";

/**
 * The viewer's table of default sizes and spacing is last-word's. The fixture is
 * generated from last-word-js, never edited:
 *   node scripts/doc-styles-fixture.mjs <path to last-word-js>
 */
interface Fixture {
  defaults: Record<string, Record<string, number>>;
  limits: Record<string, [number, number]>;
  cases: Array<{ name: string; doc: Partial<Doc>; effective: Record<string, Record<string, number>>; listIndents: number[] }>;
  refused: Array<{ styles: unknown; at: string[][] }>;
}
const fixture = JSON.parse(readFileSync("tests/fixtures/doc-styles.json", "utf8")) as Fixture;
const doc = (extra: object): Doc => ({ blocks: [], ...extra }) as unknown as Doc;

describe("the table of defaults", () => {
  it("is last-word's, key for key", () => {
    expect(stylesInForce(doc({}))).toEqual(fixture.defaults);
    expect(Object.keys(DOC_STYLE_DEFAULTS)).toEqual(Object.keys(fixture.defaults));
    expect(DOC_STYLE_LIMITS).toEqual(fixture.limits);
  });

  it("is drawn in the units a .docx holds: half-points, twips and 240ths of a line", () => {
    const look = docLook(doc({ defaultSize: 10.3, styles: { heading1: { size: 15.3, spaceAfter: 5.01, lineHeight: 1.151 } } }));
    expect(look.paragraph.lineHeight).toBe(259 / 240);
    expect(look.heading1).toMatchObject({ size: 15.5, spaceAfter: 5, lineHeight: 276 / 240 });
    expect(look.paragraph.size).toBe(10.5);
    expect(look.list.size).toBe(10.5);
  });
});

describe("a document's `styles`", () => {
  it.each(fixture.cases.map((c) => [c.name, c] as const))("comes to what last-word says: %s", (_name, c) => {
    expect(stylesInForce(doc(c.doc))).toEqual(c.effective);
    const step = docLook(doc(c.doc)).list.indentLeft;
    expect(c.listIndents.map((_, level) => step * (level + 1))).toEqual(c.listIndents);
  });

  it.each(fixture.refused.map((r) => [JSON.stringify(r.styles), r] as const))("ignores what last-word refuses, and only that: %s", (_name, r) => {
    const cleaned = JSON.parse(JSON.stringify(r.styles)) as Record<string, Record<string, unknown>>;
    for (const at of r.at) {
      if (at.length === 2) delete cleaned[at[0]!]![at[1]!];
      else if (at.length === 1) delete cleaned[at[0]!];
    }
    const whole = r.at.some((at) => at.length === 0);
    expect(stylesInForce(doc({ styles: r.styles }))).toEqual(stylesInForce(whole ? doc({}) : doc({ styles: cleaned })));
  });

  it("survives any shape of JSON", () => {
    for (const styles of [null, [], 3, "x", { list: [] }, { list: null }, { __proto__: { list: { size: 40 } } }]) {
      expect(stylesInForce(doc({ styles }))).toEqual(fixture.defaults);
    }
    for (const defaultSize of [0, -3, "12", null, Infinity]) expect(stylesInForce(doc({ defaultSize })).list.size).toBe(11);
  });
});
