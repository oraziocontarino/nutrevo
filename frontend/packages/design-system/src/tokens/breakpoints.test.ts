/**
 * The breakpoints are a ladder, and a ladder with a rung out of order is a
 * layout that jumps backwards as the window grows. That, and the arithmetic
 * both platforms rely on, is what this measures.
 */
import { describe, expect, it } from "vitest";
import {
  atLeast,
  breakpointOf,
  breakpoints,
  remOf,
  ROOT_FONT_SIZE,
  type BreakpointKey,
} from "./breakpoints";

const LADDER: readonly BreakpointKey[] = ["sm", "md", "lg", "xl"];

describe("breakpoints", () => {
  it("climbs strictly", () => {
    const widths = LADDER.map((key) => breakpoints[key]);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(new Set(widths).size).toBe(widths.length);
  });

  it("is the 30 / 48 / 64 / 80 rem ladder the design speaks", () => {
    expect(LADDER.map(remOf)).toEqual([30, 48, 64, 80]);
    expect(ROOT_FONT_SIZE).toBe(16);
  });

  it("has whole pixels, because React Native lays out in numbers", () => {
    for (const key of LADDER) {
      expect(Number.isInteger(breakpoints[key])).toBe(true);
    }
  });
});

describe("atLeast", () => {
  it("includes the breakpoint itself, exactly like min-width", () => {
    expect(atLeast(breakpoints.md, "md")).toBe(true);
    expect(atLeast(breakpoints.md - 1, "md")).toBe(false);
  });

  it("is true for every rung below the width", () => {
    expect(LADDER.filter((key) => atLeast(1024, key))).toEqual([
      "sm",
      "md",
      "lg",
    ]);
  });
});

describe("breakpointOf", () => {
  it("names the largest rung reached", () => {
    expect(breakpointOf(320)).toBe(null);
    expect(breakpointOf(480)).toBe("sm");
    expect(breakpointOf(900)).toBe("md");
    expect(breakpointOf(1024)).toBe("lg");
    expect(breakpointOf(4000)).toBe("xl");
  });

  it("agrees with atLeast at every rung", () => {
    for (const key of LADDER) {
      expect(breakpointOf(breakpoints[key])).toBe(key);
    }
  });
});
