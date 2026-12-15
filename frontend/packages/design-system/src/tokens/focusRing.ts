/**
 * The keyboard focus ring: how thick it is and how far it sits from the control.
 * The colour is a theme token (`colors.focusRing`), because it changes with the
 * theme; the geometry does not.
 *
 * A control that cannot afford an outside ring (a tab, a list row, a dialog)
 * draws the same ring inwards with `calc(-1 * var(--nv-focus-ring-offset))`.
 */
export const focusRing = {
  width: 2,
  offset: 2,
} as const;

export type FocusRing = typeof focusRing;
