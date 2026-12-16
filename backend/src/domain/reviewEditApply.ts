/**
 * What an approved proposal does to an evaluation.
 *
 * It produces the **next version**; it changes nothing in place. The previous version
 * stays where it is and gains a `supersededBy`, which is the whole promise of the
 * review edits: nothing is ever deleted, not an evaluation and not a proposal.
 *
 * No threshold and no weight is written here either. A corrected recipe goes back
 * through `scoreRecipe()`; the level and the label of a hand corrected criterion come
 * from `levelForScore()` and `CRITERION_LABEL_KEYS_BY_LEVEL`, and the letter and the
 * band from `toGrade()` and `toScoreBand()` — all of the shared domain. The one piece
 * of arithmetic in this file is the weighted average, and the weights it uses are the
 * ones the engine already put on each criterion.
 */
import {
  CRITERION_LABEL_KEYS_BY_LEVEL,
  levelForScore,
  toGrade,
  toScoreBand,
  type CriterionScore,
  type Evaluation,
  type IngredientFlag,
  type ReviewEditChange,
  type ScoreResult,
} from "@nutrevo/contracts";

/** What a proposal is applied to, and what comes out of it. */
export interface AppliedEdit {
  readonly scored: ScoreResult;
  readonly rationale: string;
  readonly rationaleSource: Evaluation["rationaleSource"];
  /** The composition as the proposal would read it, when it changed one. */
  readonly recipeChanged: boolean;
}

/** A score as the engine would clamp it: whole, between 0 and 100. */
function clampScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** The overall score of a set of criteria, weighted the way the engine weighted them. */
export function overallOf(criteria: readonly CriterionScore[]): number {
  return clampScore(
    criteria.reduce(
      (total, criterion) => total + criterion.score * criterion.weight,
      0,
    ),
  );
}

/** One criterion with a human's number on it. */
function withScore(
  criteria: readonly CriterionScore[],
  criterion: CriterionScore["criterion"],
  score: number,
): CriterionScore[] {
  return criteria.map((entry) => {
    if (entry.criterion !== criterion) {
      return entry;
    }

    // `measured` and `scale` stay: they are what the label says, and the reviewer
    // did not change the label. What they did change is the verdict, so `level`
    // and `labelKey` follow the new number instead of the old reading — otherwise
    // the sheet shows a green dot next to a red score. The threshold is not
    // written here: `levelForScore` is the engine's own, imported.
    const next = clampScore(score);
    const level = levelForScore(next);

    return {
      ...entry,
      score: next,
      level,
      labelKey: CRITERION_LABEL_KEYS_BY_LEVEL[criterion][level],
    };
  });
}

/** The flags, with one added or one taken away. */
function withFlag(
  flags: readonly IngredientFlag[],
  change: Extract<ReviewEditChange, { field: "flag" }>,
): IngredientFlag[] {
  const without = flags.filter(
    (flag) =>
      !(
        flag.ingredientName === change.ingredientName &&
        flag.code === change.code
      ),
  );

  return change.action === "remove"
    ? without
    : [
        ...without,
        {
          ingredientName: change.ingredientName,
          severity: change.severity,
          code: change.code,
        },
      ];
}

/**
 * Applies the changes of a proposal to a score the engine produced.
 *
 * `scored` is already the result of `scoreRecipe()` over the composition as it
 * stands **after** a `recipe` change, when there was one: re-scoring belongs to the
 * caller, which is the only one holding the product.
 */
export function applyChanges(
  scored: ScoreResult,
  changes: readonly ReviewEditChange[],
  current: Pick<Evaluation, "rationale" | "rationaleSource">,
): AppliedEdit {
  let criteria: CriterionScore[] = [...scored.criteria];
  let flags: IngredientFlag[] = [...scored.flags];
  let rationale = current.rationale;
  // Untouched, a proposal does not change who explained the grade: an evaluation
  // the engine produced stays `engine` when only a criterion was corrected.
  let rationaleSource: Evaluation["rationaleSource"] = current.rationaleSource;
  let recipeChanged = false;

  for (const change of changes) {
    switch (change.field) {
      case "rationale":
        rationale = change.rationale;
        // A sentence a human wrote is marked as such: the sheet says who explained
        // the grade.
        rationaleSource = "human";
        break;

      case "criterionScore":
        criteria = withScore(criteria, change.criterion, change.score);
        break;

      case "flag":
        flags = withFlag(flags, change);
        break;

      case "recipe":
        recipeChanged = true;
        break;
    }
  }

  const overallScore = overallOf(criteria);

  return {
    scored: {
      ...scored,
      criteria,
      flags,
      overallScore,
      grade: toGrade(overallScore),
      band: toScoreBand(overallScore),
    },
    rationale,
    rationaleSource,
    recipeChanged,
  };
}
