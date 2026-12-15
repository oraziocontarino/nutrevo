/**
 * The side of a square glyph — icon, tick, chevron, status dot, spinner arc —
 * in device independent pixels.
 *
 * Absolute, not `em`: an icon sized from the font size of whatever wraps it
 * changes behind your back when a label grows, and the two platforms then
 * disagree. React Native has no `em` at all.
 */
export const iconSizes = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export type IconSizes = typeof iconSizes;
export type IconSizeKey = keyof IconSizes;
