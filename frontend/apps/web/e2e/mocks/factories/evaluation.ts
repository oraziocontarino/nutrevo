/**
 * The judgement of a product: the seven criteria, the score, the letter, the word.
 *
 * The scale of a criterion is **not written here**: it is `criterionScale` of
 * `@nutrevo/contracts`, the very function the backend scores with, and the level is
 * `levelForValue` read off that scale. That is how a faked `CriterionScore` carries a
 * `scale` coherent with its `measured` — the rule of the `nutrevo-mocks` skill — for
 * free, whatever the thresholds happen to be today. A bar drawn in a test is then the
 * bar the reader would really see.
 *
 * `assertCoherent` is the belt on top: a hand written override that puts the value
 * outside its bands, or the level in the wrong one, crashes the factory instead of
 * producing a test that quietly draws a lie.
 */
import {
  CRITERION_DIRECTIONS,
  CRITERION_LABEL_KEYS_BY_LEVEL,
  CRITERION_UNITS,
  CRITERION_WEIGHTS,
  criterionScale,
  levelForScore,
  levelForValue,
  SCORE_CRITERIA,
  SCORING_VERSION,
  toGrade,
  toScoreBand,
  type Additive,
  type CriterionScore,
  type Evaluation,
  type ScaleContext,
  type ScoreCriterion,
} from "@nutrevo/contracts";

/** The product of `aProduct()`: a dry complete food for an adult dog. */
export const A_SCALE_CONTEXT: ScaleContext = {
  species: "dog",
  form: "dry",
  lifeStage: "adult",
};

/**
 * What was read on the product of `aProduct()`, criterion by criterion. The three
 * that measure the analytical panel carry exactly the numbers of that panel.
 */
const DEFAULT_MEASURED: Readonly<Record<ScoreCriterion, number>> = {
  ingredientQuality: 72,
  proteinSource: 28,
  transparency: 62,
  nutritionalAdequacy: 28,
  carbohydrateLoad: 38.5,
  additives: 1,
  energyDensity: 372,
};

/**
 * The score of each criterion. All seven are sixteenths of the total, so these add up
 * to exactly 71 and the gauge shows a whole number.
 */
const DEFAULT_SCORES: Readonly<Record<ScoreCriterion, number>> = {
  ingredientQuality: 80,
  proteinSource: 80,
  transparency: 56,
  nutritionalAdequacy: 80,
  carbohydrateLoad: 56,
  additives: 64,
  energyDensity: 64,
};

export type CriterionScoreOverrides = Partial<CriterionScore> & {
  /** What was measured, `null` when the label does not say enough. */
  value?: number | null;
  /** Species, form and life stage: every threshold of the scale depends on them. */
  context?: ScaleContext;
};

/** Throws when a criterion would draw a bar the engine could never have produced. */
function assertCoherent(criterion: CriterionScore): void {
  const { scale, measured, level } = criterion;
  if (scale === null || measured === null) {
    return;
  }

  const last = scale.bands[scale.bands.length - 1];
  const covers =
    measured.value >= scale.min &&
    (measured.value <= scale.max ||
      (scale.openEnded && last !== undefined && last.to === null));
  if (!covers) {
    throw new Error(
      `aCriterionScore(${criterion.criterion}): the measured value ${String(measured.value)} falls outside the axis ${String(scale.min)}–${String(scale.max)}.`,
    );
  }

  const expected = levelForValue(scale, measured.value);
  if (expected !== level) {
    throw new Error(
      `aCriterionScore(${criterion.criterion}): the value ${String(measured.value)} falls in the "${expected}" band but the level says "${level}".`,
    );
  }
}

/**
 * One of the seven criteria, ready to be drawn.
 *
 * ```ts
 * aCriterionScore("energyDensity", { value: 640 }) // bad: past the "poor" threshold
 * aCriterionScore("transparency", { value: null }) // nothing measurable, no bar
 * ```
 */
export function aCriterionScore(
  criterion: ScoreCriterion,
  overrides: CriterionScoreOverrides = {},
): CriterionScore {
  const { value, context = A_SCALE_CONTEXT, ...rest } = overrides;

  const measuredValue =
    value === undefined ? DEFAULT_MEASURED[criterion] : value;
  const score = rest.score ?? DEFAULT_SCORES[criterion];
  const measured =
    measuredValue === null
      ? null
      : { value: measuredValue, unit: CRITERION_UNITS[criterion] };
  const scale =
    measuredValue === null ? null : criterionScale(criterion, context);
  const level =
    scale === null || measured === null
      ? levelForScore(score)
      : levelForValue(scale, measured.value);

  const built: CriterionScore = {
    criterion,
    direction: CRITERION_DIRECTIONS[criterion],
    level,
    score,
    weight: CRITERION_WEIGHTS[criterion],
    measured,
    scale,
    labelKey:
      measured === null
        ? CRITERION_LABEL_KEYS_BY_LEVEL[criterion].unknown
        : CRITERION_LABEL_KEYS_BY_LEVEL[criterion][level],
    findings: [],
    ...rest,
  };

  assertCoherent(built);
  return built;
}

/** All seven, always: the contract refuses a subset. */
export function sevenCriteria(
  context: ScaleContext = A_SCALE_CONTEXT,
): CriterionScore[] {
  return SCORE_CRITERIA.map((criterion) =>
    aCriterionScore(criterion, { context }),
  );
}

/** The additive the recipe of `aProduct()` carries: a real code, and a real card. */
export function anAdditive(overrides: Partial<Additive> = {}): Additive {
  return {
    code: "e320",
    name: "BHA",
    category: "antioxidant",
    risk: "moderate",
    descriptionKey: "additive.e320",
    sources: [
      {
        url: "https://efsa.example/e320",
        title: "E320 — valutazione del rischio",
        retrievedAt: "2026-02-01T08:00:00.000Z",
        kind: "database",
      },
    ],
    ...overrides,
  };
}

/** Two decimals: an overall score never drifts by a hundredth between two runs. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export type EvaluationOverrides = Partial<Evaluation> & {
  context?: ScaleContext;
};

/**
 * The evaluation of a product. The overall score is the weighted mean of the criteria
 * unless a test says otherwise, and the letter and the word come from `toGrade` and
 * `toScoreBand` — never from a table copied in here.
 */
export function anEvaluation(overrides: EvaluationOverrides = {}): Evaluation {
  const { context = A_SCALE_CONTEXT, ...rest } = overrides;
  const criteria = rest.criteria ?? sevenCriteria(context);
  const overallScore =
    rest.overallScore ??
    round2(
      criteria.reduce(
        (total, criterion) => total + criterion.score * criterion.weight,
        0,
      ),
    );

  return {
    id: "evl-buona-crocchetta-1",
    productId: "prd-buona-crocchetta-adult",
    version: 1,
    overallScore,
    grade: toGrade(overallScore),
    band: toScoreBand(overallScore),
    criteria,
    additives: [anAdditive()],
    flags: [],
    rationale:
      "Il primo ingrediente è carne di pollo dichiarata e le proteine sono sopra l'atteso; pesano i carboidrati e un antiossidante di sintesi.",
    rationaleSource: "ai",
    scoringVersion: SCORING_VERSION,
    createdAt: "2026-03-14T08:05:00.000Z",
    ...rest,
  };
}
