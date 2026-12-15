/**
 * The smallest area a finger may be asked to hit, in device independent pixels.
 *
 * 44 is the floor WCAG 2.5.5 (AAA) and the Apple HIG agree on, and the one
 * Android's 48dp clears. It exists as a token because the mobile layer needs it
 * in a dozen places — a `Checkbox` box is 20 wide, a close button 24 — and a
 * number repeated a dozen times is a number that drifts.
 *
 * Not emitted as a CSS variable: on the web the same guarantee comes from
 * `controlSizes` plus the pointer-coarse media query, so `theme.css` does not
 * change because of this file.
 */
export const touchTargets = {
  minimum: 44,
} as const;

export type TouchTargets = typeof touchTargets;
