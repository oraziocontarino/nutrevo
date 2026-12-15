/**
 * From an overall score to the letter, and to the word, shown to the user.
 *
 * Pure module, shared by frontend and backend. The thresholds are exported, not hidden
 * inside the functions, because the interface draws the whole scale next to the score:
 * if it read them from somewhere else, the drawing and the grade could disagree.
 *
 * The letter and the word are cut at the very same scores, on purpose: «57/100 Buono»
 * and a `C` must never tell two different stories.
 */
import {
  GRADE_LETTERS,
  SCORE_BANDS,
  type Grade,
  type ScoreBand,
} from "../schemas/evaluation.js";

/** One step of the scale: the letter, the word and the score they start at. */
export interface GradeThreshold {
  readonly grade: Grade;
  readonly band: ScoreBand;
  /** The lowest overall score that still gets this letter. */
  readonly minimumScore: number;
  /** The highest overall score that still gets it. */
  readonly maximumScore: number;
}

/**
 * The scale, best first: A/excellent 85-100, B/good 70-84, C/mediocre 55-69,
 * D/poor 40-54, E/bad 0-39.
 */
export const GRADE_THRESHOLDS = [
  { grade: "A", band: "excellent", minimumScore: 85, maximumScore: 100 },
  { grade: "B", band: "good", minimumScore: 70, maximumScore: 84 },
  { grade: "C", band: "mediocre", minimumScore: 55, maximumScore: 69 },
  { grade: "D", band: "poor", minimumScore: 40, maximumScore: 54 },
  { grade: "E", band: "bad", minimumScore: 0, maximumScore: 39 },
] as const satisfies readonly GradeThreshold[];

/** The worst letter and the worst word, what every score falls back to. */
const LAST_GRADE: Grade = GRADE_LETTERS[GRADE_LETTERS.length - 1] ?? "E";
const LAST_BAND: ScoreBand = SCORE_BANDS[SCORE_BANDS.length - 1] ?? "bad";

/** The step an overall score falls in, or `null` when the score is not a number. */
function thresholdFor(score: number): GradeThreshold | null {
  if (!Number.isFinite(score)) {
    return null;
  }

  const bounded = Math.min(100, Math.max(0, score));
  for (const threshold of GRADE_THRESHOLDS) {
    if (bounded >= threshold.minimumScore) {
      return threshold;
    }
  }

  return null;
}

/**
 * The letter of an overall score.
 *
 * A score outside 0-100 is brought back inside instead of throwing: a grade is never
 * worth failing a request for, and the engine already clamps what it produces.
 */
export function toGrade(score: number): Grade {
  return thresholdFor(score)?.grade ?? LAST_GRADE;
}

/** The same score said in words, for the sheet that writes «57/100 Buono». */
export function toScoreBand(score: number): ScoreBand {
  return thresholdFor(score)?.band ?? LAST_BAND;
}
