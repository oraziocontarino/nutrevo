/**
 * The press area, not the drawing.
 *
 * A checkbox box is 20 wide and a close button 24: drawn at that size they are
 * right, pressed at that size they are a miss. `hitSlopFor` returns the margin
 * that grows the press area to `touchTargets.minimum` on every side, which is
 * what React Native's `hitSlop` wants.
 *
 * Internal: not exported from `index.ts`.
 */
import { touchTargets } from "../tokens";

export const hitSlopFor = (drawnSize: number): number =>
  Math.max(0, Math.ceil((touchTargets.minimum - drawnSize) / 2));
