/**
 * The DOCUMENT's colours: data, never theme.
 *
 * A sheet is white paper in every app colour scheme, and what is drawn on it
 * uses the writer's defaults, so the preview matches Word's rendering of the
 * same file. A host theme must not restyle a document, any more than it restyles
 * a PDF. These are the only colour literals in this package's TypeScript; the
 * chrome around the document reads `--fancy-*` tokens instead.
 *
 * `*.colors.ts` is the suffix the kit keeps literal by design, and the alignment
 * dashboard's Design card excludes it; tests/theme-tokens.test.tsx pins each value.
 */

/** The page. */
export const PAPER = "#FFFFFF";
/** Word's "auto" colour: default text, a border or rule with no colour of its own. */
export const INK = "#000000";
/** last-word's header-row fill. */
export const HEADER_FILL = "#E7E7E7";
/** last-word's code-block and inline-code fill. */
export const CODE_FILL = "#F2F2F2";
/** Word's Hyperlink style. */
export const LINK_COLOR = "#0563C1";
/** last-word's quote text. */
export const QUOTE_COLOR = "#595959";
/** last-word's header / footer band text. */
export const BAND_COLOR = "#6B7280";
/** fine-print's signature field label. */
export const SIGN_LABEL_COLOR = "#6B7280";
/** fine-print's rule under a signature field, a dark grey. */
export const SIGN_RULE_COLOR = "#333333";
/** last-word's default chart palette (Office's), so an unstyled chart is the colour it is in Word. */
export const OFFICE_PALETTE = ["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47", "#264478", "#9E480E"];
