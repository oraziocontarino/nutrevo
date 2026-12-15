/**
 * The widths at which the layout changes, in device independent pixels.
 *
 * The ladder is written in rem in the design conversation — 30 / 48 / 64 / 80 —
 * and stored here in pixels at a 16px root, because React Native has no rem and
 * `useWindowDimensions()` returns numbers. `remOf` gives the other reading back.
 *
 * THE TRAP, and it is silent: a media query CANNOT read a custom property.
 * `@media (min-width: var(--nv-breakpoint-md))` never matches — the query is
 * evaluated before custom properties are resolved, and the browser drops the
 * whole block without a word in the console.
 *
 * So `--nv-breakpoint-*` is generated into theme.css, but only as
 * documentation — something to read, and to use in a `calc()` or a `width:`,
 * where a variable does work. Inside a `@media` the number is written out, with
 * the token named in the comment above it, as every .css of this package does.
 * The queries are written in rem on purpose: they then follow the reader's own
 * font size, which a px query ignores.
 */
export const breakpoints = {
  /** A large phone held upright. */
  sm: 480,
  /** A tablet upright: where the drawer stops being the only navigation. */
  md: 768,
  /** A laptop: where the sidebar can stay open. */
  lg: 1024,
  /** A wide desktop: where the content stops growing and gets centred. */
  xl: 1280,
} as const;

export type Breakpoints = typeof breakpoints;
export type BreakpointKey = keyof Breakpoints;

/** The root font size the rem readings above assume. */
export const ROOT_FONT_SIZE = 16;

/** The same width in rem — the unit the media queries of this package use. */
export const remOf = (key: BreakpointKey): number =>
  breakpoints[key] / ROOT_FONT_SIZE;

/**
 * Whether a width has reached a breakpoint. Mobile asks this of
 * `useWindowDimensions().width`; the web asks it of a media query instead.
 * Inclusive, exactly like `min-width`.
 */
export const atLeast = (width: number, key: BreakpointKey): boolean =>
  width >= breakpoints[key];

/** The largest breakpoint a width has reached, or `null` below the smallest. */
export const breakpointOf = (width: number): BreakpointKey | null => {
  const keys: readonly BreakpointKey[] = ["xl", "lg", "md", "sm"];
  return keys.find((key) => atLeast(width, key)) ?? null;
};
