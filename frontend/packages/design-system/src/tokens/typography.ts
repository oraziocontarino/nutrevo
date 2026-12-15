/**
 * Typography: families, sizes, weights, line heights.
 * Sizes are pixels (numbers), line heights are unitless multipliers: both work
 * as they are in React Native, and the CSS generator adds `px` where needed.
 */
export const typography = {
  family: {
    sans: '"Inter", "Segoe UI", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  size: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 26,
    xxl: 34,
    display: 48,
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.7,
  },
} as const;

export type Typography = typeof typography;
