/**
 * Elevation. Strings, because a CSS shadow is one value; the mobile layer reads
 * `shadowElevation` instead, which is what React Native understands.
 */
export const shadows = {
  none: "none",
  sm: "0 1px 2px rgba(10, 20, 16, 0.08)",
  md: "0 2px 8px rgba(10, 20, 16, 0.12)",
  lg: "0 8px 24px rgba(10, 20, 16, 0.16)",
} as const;

/** The same ladder as `shadows`, as the numeric elevation React Native takes. */
export const shadowElevation = {
  none: 0,
  sm: 1,
  md: 3,
  lg: 8,
} as const;

export type Shadows = typeof shadows;
export type ShadowElevation = typeof shadowElevation;
