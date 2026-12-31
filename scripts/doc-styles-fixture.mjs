/**
 * Regenerates tests/fixtures/doc-styles.json from a last-word-js checkout:
 *
 *   node scripts/doc-styles-fixture.mjs <path to last-word-js>
 *
 * The source is last-word-js's own test/fixtures/doc-styles.json, which its suite holds
 * `Agent.styles()`, its writer and its validator to, and which the PHP and Python packages
 * share byte for byte. Only what a viewer can disagree with is kept: the table of defaults,
 * the limits, what documents with `styles` come to, and what validation refuses.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const checkout = process.argv[2];
if (!checkout) {
  console.error("usage: node scripts/doc-styles-fixture.mjs <path to last-word-js>");
  process.exit(1);
}
const raw = readFileSync(join(checkout, "test/fixtures/doc-styles.json"), "utf8").replace(/\r\n/g, "\n");
const source = JSON.parse(raw);

const fixture = {
  about:
    "last-word's table of default sizes and spacing, and what its `styles` object comes to. Generated from last-word-js, never edited: node scripts/doc-styles-fixture.mjs <path to last-word-js>.",
  sourceSha256: createHash("sha256").update(raw).digest("hex"),
  defaults: source.defaults,
  limits: source.limits,
  cases: source.cases.map(({ name, doc, effective, listIndents }) => ({
    name,
    doc: { ...(doc.defaultSize === undefined ? {} : { defaultSize: doc.defaultSize }), styles: doc.styles },
    effective,
    listIndents: listIndents.map((xml) => Number(/w:left="(\d+)"/.exec(xml)[1]) / 20),
  })),
  refused: source.refused,
};
const out = new URL("../tests/fixtures/doc-styles.json", import.meta.url);
writeFileSync(out, `${JSON.stringify(fixture, null, 1)}\n`);
console.log(`${fixture.cases.length} cases, ${fixture.refused.length} refused`);
