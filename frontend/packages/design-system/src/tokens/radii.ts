/** Corner radii, in device independent pixels. `pill` is "as round as it gets". */
export const radii = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 20,
  pill: 999,
} as const;

export type Radii = typeof radii;
export type RadiusKey = keyof Radii;
