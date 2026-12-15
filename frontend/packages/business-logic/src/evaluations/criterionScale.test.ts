/**
 * The axis is read, never produced: the odd scale of the fixtures — a negative start,
 * a boundary at 3.5, an open end at 817 — comes back untouched. An implementation
 * that quietly tidied it up would be caught here.
 */
import { describe, expect, it } from "vitest";
import { anOddScale } from "../test/fixtures.js";
import { criterionScaleOf } from "./criterionScale.js";
import type { ExplanationRow } from "./useScoreExplanation.js";

function aRow(overrides: Partial<ExplanationRow> = {}): ExplanationRow {
  return {
    criterion: "additives",
    score: 42,
    weight: 0.1,
    weighted: 4.2,
    labelKey: "additives.few",
    direction: "negative",
    level: "moderate",
    measured: { value: 617, unit: "count" },
    scale: anOddScale,
    ...overrides,
  };
}

describe("criterionScaleOf", () => {
  it("hands over the contract's own bounds and bands, and the measured value", () => {
    expect(criterionScaleOf(aRow())).toEqual({
      min: -40,
      max: 817,
      openEnded: true,
      bands: anOddScale.bands,
      value: 617,
    });
  });

  it("draws nothing when the criterion has no axis", () => {
    expect(criterionScaleOf(aRow({ scale: null }))).toBeUndefined();
  });

  it("draws nothing when the label did not say enough to measure it", () => {
    expect(criterionScaleOf(aRow({ measured: null }))).toBeUndefined();
  });
});
