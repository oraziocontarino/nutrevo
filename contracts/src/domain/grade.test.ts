/**
 * The scale, proved at every boundary: a letter that moves one point is a letter that
 * moves for everybody, the backend that stores it and the interface that draws it.
 */
import { describe, expect, it } from "vitest";
import { GRADE_THRESHOLDS, toGrade, toScoreBand } from "./grade.js";
import {
  GRADE_LETTERS,
  SCORE_BANDS,
  type Grade,
  type ScoreBand,
} from "../schemas/evaluation.js";

/** Every boundary of the scale, from just below to just above. */
const BOUNDARIES: readonly (readonly [number, Grade, ScoreBand])[] = [
  [100, "A", "excellent"],
  [85, "A", "excellent"],
  [84, "B", "good"],
  [70, "B", "good"],
  [69, "C", "mediocre"],
  [55, "C", "mediocre"],
  [54, "D", "poor"],
  [40, "D", "poor"],
  [39, "E", "bad"],
  [0, "E", "bad"],
];

describe("toGrade", () => {
  it.each(BOUNDARIES)("gives %i the letter %s", (score, grade) => {
    expect(toGrade(score)).toBe(grade);
  });

  it("brings a score outside 0-100 back inside instead of throwing", () => {
    expect(toGrade(140)).toBe("A");
    expect(toGrade(-20)).toBe("E");
  });

  it("falls back to the worst letter for anything that is not a real score", () => {
    expect(toGrade(Number.NaN)).toBe("E");
    expect(toGrade(Number.POSITIVE_INFINITY)).toBe("E");
    expect(toScoreBand(Number.NaN)).toBe("bad");
  });
});

describe("toScoreBand", () => {
  it.each(BOUNDARIES)("says %i in words as %s", (score, _grade, band) => {
    expect(toScoreBand(score)).toBe(band);
  });

  it("cuts the words exactly where it cuts the letters", () => {
    for (let score = 0; score <= 100; score += 1) {
      const threshold = GRADE_THRESHOLDS.find(
        (entry) => entry.grade === toGrade(score),
      );
      expect(toScoreBand(score)).toBe(threshold?.band);
    }
  });
});

describe("GRADE_THRESHOLDS", () => {
  it("names every letter and every word, once", () => {
    expect(GRADE_THRESHOLDS.map((entry) => entry.grade)).toEqual([
      ...GRADE_LETTERS,
    ]);
    expect(GRADE_THRESHOLDS.map((entry) => entry.band)).toEqual([
      ...SCORE_BANDS,
    ]);
  });

  it("covers 0 to 100 with no gap and no overlap", () => {
    const steps = [...GRADE_THRESHOLDS].reverse();
    expect(steps[0]?.minimumScore).toBe(0);
    expect(steps[steps.length - 1]?.maximumScore).toBe(100);

    steps.forEach((step, index) => {
      expect(step.maximumScore).toBeGreaterThanOrEqual(step.minimumScore);
      const next = steps[index + 1];
      if (next !== undefined) {
        expect(next.minimumScore).toBe(step.maximumScore + 1);
      }
    });
  });

  it("gives every whole score of 0-100 exactly one step", () => {
    for (let score = 0; score <= 100; score += 1) {
      const matching = GRADE_THRESHOLDS.filter(
        (step) => score >= step.minimumScore && score <= step.maximumScore,
      );
      expect(matching).toHaveLength(1);
    }
  });
});
