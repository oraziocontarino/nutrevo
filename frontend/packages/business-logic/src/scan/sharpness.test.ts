/**
 * Telling a frame that is in focus from one that is not.
 *
 * The frame gate's 8×8 thumbnail cannot do this and was never asked to: each of
 * its cells is the average of a sixty-fourth of the picture, so every edge in the
 * frame has already been averaged away before the gate sees it. Blur destroys
 * edges and nothing else; a measure with no edges in front of it is measuring
 * nothing.
 */
import { describe, expect, it } from "vitest";
import { DETAIL_SIDE, sharpnessOf } from "./sharpness.js";

/** A grid of upright strokes, three cells apart: print, as a measure sees it. */
function printed(side: number): readonly number[] {
  return Array.from({ length: side * side }, (_unused, index) =>
    (index % side) % 3 === 0 ? 30 : 220,
  );
}

/** The same grid, through a 3×3 box blur: the same picture, out of focus. */
function blurred(grid: readonly number[], side: number): readonly number[] {
  return grid.map((_unused, index) => {
    const row = Math.floor(index / side);
    const column = index % side;
    let total = 0;
    let count = 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const y = row + dy;
        const x = column + dx;
        if (y < 0 || x < 0 || y >= side || x >= side) continue;
        total += grid[y * side + x] ?? 0;
        count += 1;
      }
    }

    return total / count;
  });
}

describe("sharpnessOf", () => {
  it("scores a focused picture above the same picture out of focus", () => {
    const sharp = printed(DETAIL_SIDE);

    expect(sharpnessOf(sharp)).toBeGreaterThan(
      sharpnessOf(blurred(sharp, DETAIL_SIDE)),
    );
  });

  it("scores a blur above a heavier blur, so a burst can be ordered", () => {
    // Not merely «sharp beats blurred»: the burst picks the *best* of several
    // imperfect frames, so the measure has to rank them, not just classify them.
    const sharp = printed(DETAIL_SIDE);
    const once = blurred(sharp, DETAIL_SIDE);
    const twice = blurred(once, DETAIL_SIDE);

    expect(sharpnessOf(once)).toBeGreaterThan(sharpnessOf(twice));
  });

  it("gives a flat field nothing at all", () => {
    expect(
      sharpnessOf(Array.from({ length: DETAIL_SIDE * DETAIL_SIDE }, () => 120)),
    ).toBe(0);
  });

  it("refuses a grid that is not the shape it was promised", () => {
    expect(sharpnessOf([1, 2, 3])).toBe(0);
  });
});
