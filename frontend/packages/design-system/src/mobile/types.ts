/**
 * The literal unions the mobile components speak — the same file as
 * `web/types.ts`, on purpose. design-system never imports @nutrevo/contracts,
 * so the domain is mirrored here as string literals and a component stays
 * usable and testable on its own.
 */
export type { Level } from "../tokens";

/** The overall grade, uppercase as it is shown to the reader. */
export type Grade = "A" | "B" | "C" | "D" | "E";

/** How a criterion reads: more is better, or more is worse. */
export type Direction = "positive" | "negative";

/** The risk band of an additive. */
export type AdditiveRisk = "none" | "limited" | "moderate" | "high";

/** Three sizes, the same ladder everywhere. */
export type Size = "sm" | "md" | "lg";
