/**
 * Spacing, in device independent pixels.
 * Numbers, not strings: React Native wants numbers, the CSS generator adds `px`.
 */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export type Spacing = typeof spacing;
export type SpacingKey = keyof Spacing;
