/**
 * The comparison between an evaluation and the proposal about it.
 *
 * Pure, so there is no store here: the point of the function being pure rather
 * than a hook is that the web and the phone get the same answer, and this table
 * is what «the same answer» means. What it never produces is a sentence — every
 * expectation below is a key, a number or a boolean.
 */
import { describe, expect, it } from "vitest";
import type { ReviewEdit, ReviewEditChange } from "@nutrevo/contracts";
import { anEvaluation, aProduct } from "../test/fixtures.js";
import { reviewEditComparison } from "./reviewEditComparison.js";

const REVIEW_EDIT_ID = "6710f2b1c8a4e2b9d1f0a6c1";

function aProposal(changes: readonly ReviewEditChange[]): ReviewEdit {
  return {
    id: REVIEW_EDIT_ID,
    evaluationId: "6710f2b1c8a4e2b9d1f0a3c1",
    productId: "6710f2b1c8a4e2b9d1f0a3c2",
    status: "pending",
    proposedBy: "6710f2b1c8a4e2b9d1f0a5b1",
    rationale: "L'etichetta dichiara farina di pollo, non pollo fresco",
    changes: [...changes],
    createdAt: "2026-03-15T09:00:00.000Z",
  };
}

describe("reviewEditComparison", () => {
  it("puts the reasoning as it reads next to the one proposed", () => {
    const [row] = reviewEditComparison(
      aProposal([{ field: "rationale", rationale: "A livelier sentence." }]),
      anEvaluation({ rationale: "A dull but complete recipe." }),
    );

    expect(row).toEqual({
      key: "rationale-0",
      field: "rationale",
      current: "A dull but complete recipe.",
      proposed: "A livelier sentence.",
      hasChanged: true,
    });
  });

  it("reads the current score off the criterion the proposal names", () => {
    const evaluation = anEvaluation();
    const current = evaluation.criteria.find(
      (criterion) => criterion.criterion === "ingredientQuality",
    )?.score;
    expect(current).toBeDefined();

    const [row] = reviewEditComparison(
      aProposal([
        { field: "criterionScore", criterion: "ingredientQuality", score: 64 },
      ]),
      evaluation,
    );

    expect(row).toMatchObject({
      field: "criterionScore",
      criterion: "ingredientQuality",
      current,
      proposed: 64,
    });
  });

  /*
   * The case the brief asks for by name. A proposal is allowed to ask for the
   * value that is already there — nothing refuses it — and an administrator has
   * to be able to see that before approving a change that changes nothing. The
   * row is still returned: dropping it would hide part of the proposal.
   */
  it("says a field does not change when the proposal asks for what is there", () => {
    const evaluation = anEvaluation();
    const criterion = evaluation.criteria[0];
    expect(criterion).toBeDefined();
    if (criterion === undefined) return;

    const rows = reviewEditComparison(
      aProposal([
        {
          field: "criterionScore",
          criterion: criterion.criterion,
          score: criterion.score,
        },
        { field: "rationale", rationale: evaluation.rationale },
      ]),
      evaluation,
    );

    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.hasChanged)).toEqual([false, false]);
    expect(rows[0]).toMatchObject({ current: criterion.score });
  });

  it("has no «before» while the evaluation is still loading", () => {
    const [row] = reviewEditComparison(
      aProposal([
        { field: "criterionScore", criterion: "additives", score: 40 },
      ]),
      undefined,
    );

    expect(row).toMatchObject({ current: undefined, hasChanged: true });
  });

  it("reads whether a flag is there instead of guessing it from the action", () => {
    const evaluation = anEvaluation({
      flags: [
        {
          ingredientName: "Carni e derivati",
          severity: "warning",
          code: "unnamed_animal_by_product",
        },
      ],
    });

    const [present, absent] = reviewEditComparison(
      aProposal([
        {
          field: "flag",
          action: "add",
          ingredientName: "Carni e derivati",
          severity: "warning",
          code: "unnamed_animal_by_product",
        },
        {
          field: "flag",
          action: "remove",
          ingredientName: "Riso",
          severity: "warning",
          code: "unnamed_animal_by_product",
        },
      ]),
      evaluation,
    );

    // Adding a flag that is already on that ingredient changes nothing…
    expect(present).toMatchObject({ isPresent: true, hasChanged: false });
    // …and taking off one that is not there changes nothing either.
    expect(absent).toMatchObject({ isPresent: false, hasChanged: false });
  });

  it("counts the lines of a proposed recipe and claims no «before»", () => {
    const recipe = aProduct().recipe;

    const [row] = reviewEditComparison(
      aProposal([{ field: "recipe", recipe }]),
      anEvaluation(),
    );

    expect(row).toEqual({
      key: "recipe-0",
      field: "recipe",
      proposedIngredientCount: recipe.ingredients.length,
      hasChanged: true,
    });
  });

  it("keeps the order of the proposal and gives every row its own key", () => {
    const rows = reviewEditComparison(
      aProposal([
        { field: "rationale", rationale: "Prima" },
        { field: "criterionScore", criterion: "additives", score: 10 },
        { field: "rationale", rationale: "Poi" },
      ]),
      anEvaluation(),
    );

    expect(rows.map((row) => row.field)).toEqual([
      "rationale",
      "criterionScore",
      "rationale",
    ]);
    expect(new Set(rows.map((row) => row.key)).size).toBe(3);
  });

  it("never returns a sentence meant for a reader", () => {
    const rows = reviewEditComparison(
      aProposal([
        {
          field: "flag",
          action: "add",
          ingredientName: "BHA",
          severity: "warning",
          code: "refined_grain",
        },
      ]),
      anEvaluation(),
    );

    // Everything that leaves this module is a key, a number or a boolean; the
    // only free text is what the proposal itself quotes.
    expect(JSON.stringify(rows)).not.toMatch(/Da aggiungere|Da togliere/);
  });
});
