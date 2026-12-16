/**
 * What the evaluation says now, and what the proposal would make it say.
 *
 * **Pure, and deliberately not a hook.** The two surfaces draw the comparison in
 * two different shapes — a three-column table on the web, a stack of rows on a
 * phone — and the only way that stays honest is if the *answer* is the same on
 * both and only the drawing differs. A hook would have tied the comparison to a
 * render; a function takes the two states and gives back the differences.
 *
 * **Keys, never sentences.** A row carries `field`, a criterion, a flag code, a
 * number: the words come from `@nutrevo/i18n` in the app, the way every other
 * contract-shaped thing in this project works. The day the wording of «Da
 * togliere» changes, nothing here moves.
 *
 * `hasChanged` is the one judgement this file makes, and it is worth making: a
 * proposal that asks for the value that is already there is not a correction, and
 * an administrator should be able to see that before approving it. A row is still
 * returned — hiding it would hide the proposal.
 *
 * What is missing from `current` is missing for a reason rather than by oversight:
 * an `Evaluation` carries criteria, flags and a rationale, but **not the recipe**,
 * so a `recipe` change has no «before» to put next to it and says so with
 * `undefined`. Inventing a zero there would read as «the product has no
 * ingredients», which is a lie the table would tell in passing.
 */
import type {
  Evaluation,
  IngredientFlagCode,
  ReviewEdit,
  ReviewEditChange,
  ScoreCriterion,
} from "@nutrevo/contracts";

/** What every row carries, whatever it is about. */
interface ComparisonRowBase {
  /** Stable within one comparison: a list key, not an identifier of anything. */
  readonly key: string;
  /** Whether the proposal would actually move something. */
  readonly hasChanged: boolean;
}

/** The reasoning rewritten. */
export interface RationaleComparisonRow extends ComparisonRowBase {
  readonly field: "rationale";
  /** The reasoning as it reads now, or `undefined` when the evaluation is unread. */
  readonly current: string | undefined;
  readonly proposed: string;
}

/** One criterion corrected. */
export interface CriterionScoreComparisonRow extends ComparisonRowBase {
  readonly field: "criterionScore";
  readonly criterion: ScoreCriterion;
  readonly current: number | undefined;
  readonly proposed: number;
}

/** One flag added to, or taken off, one ingredient. */
export interface FlagComparisonRow extends ComparisonRowBase {
  readonly field: "flag";
  readonly action: "add" | "remove";
  readonly ingredientName: string;
  readonly code: IngredientFlagCode;
  /** Whether that flag is on that ingredient as things stand. */
  readonly isPresent: boolean;
}

/** The composition itself rewritten, which makes the engine score it again. */
export interface RecipeComparisonRow extends ComparisonRowBase {
  readonly field: "recipe";
  /** How many lines the proposal would leave. An evaluation has no «before». */
  readonly proposedIngredientCount: number;
}

export type ReviewEditComparisonRow =
  | RationaleComparisonRow
  | CriterionScoreComparisonRow
  | FlagComparisonRow
  | RecipeComparisonRow;

/**
 * The differences between an evaluation and the proposal about it, in order.
 *
 * @param reviewEdit the proposal, whose `changes` keep the order they were made in
 * @param evaluation the evaluation as it stands, or `undefined` while it loads
 */
export function reviewEditComparison(
  reviewEdit: ReviewEdit,
  evaluation: Evaluation | undefined,
): ReviewEditComparisonRow[] {
  return reviewEdit.changes.map((change, index) =>
    rowOf(change, evaluation, index),
  );
}

function rowOf(
  change: ReviewEditChange,
  evaluation: Evaluation | undefined,
  index: number,
): ReviewEditComparisonRow {
  const key = `${change.field}-${String(index)}`;

  switch (change.field) {
    case "rationale": {
      const current = evaluation?.rationale;
      return {
        key,
        field: "rationale",
        current,
        proposed: change.rationale,
        hasChanged: current !== change.rationale,
      };
    }
    case "criterionScore": {
      const current = evaluation?.criteria.find(
        (criterion) => criterion.criterion === change.criterion,
      )?.score;
      return {
        key,
        field: "criterionScore",
        criterion: change.criterion,
        current,
        proposed: change.score,
        hasChanged: current !== change.score,
      };
    }
    case "flag": {
      /*
       * Whether the flag is there is read off the evaluation and not guessed
       * from the action: asking to add a flag that is already on that ingredient
       * changes nothing, and the table should say so rather than show an empty
       * «before» as if the flag were new.
       */
      const isPresent =
        evaluation?.flags.some(
          (flag) =>
            flag.code === change.code &&
            flag.ingredientName === change.ingredientName,
        ) ?? false;
      return {
        key,
        field: "flag",
        action: change.action,
        ingredientName: change.ingredientName,
        code: change.code,
        isPresent,
        hasChanged: isPresent !== (change.action === "add"),
      };
    }
    case "recipe":
      // An evaluation does not carry the recipe, so «would it change anything?»
      // cannot be answered here, and answering «no» would be worse than saying
      // that a composition is being rewritten.
      return {
        key,
        field: "recipe",
        proposedIngredientCount: change.recipe.ingredients.length,
        hasChanged: true,
      };
  }
}
