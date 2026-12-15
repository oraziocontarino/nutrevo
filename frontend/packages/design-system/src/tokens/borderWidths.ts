/**
 * Stroke widths, in device independent pixels.
 *
 * `hairline` is the ordinary border of a card, an input or a separator;
 * `thick` is the stroke that carries meaning — the box of a checkbox, the
 * underline of the selected tab, the arc of the spinner.
 *
 * Numbers, not strings: React Native wants numbers, the CSS generator adds `px`.
 */
export const borderWidths = {
  none: 0,
  hairline: 1,
  thick: 2,
} as const;

export type BorderWidths = typeof borderWidths;
export type BorderWidthKey = keyof BorderWidths;
