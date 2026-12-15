/**
 * The literal unions the components speak. They mirror the domain on purpose
 * and are rewritten here as string literals: design-system never imports
 * @nutrevo/contracts, so a component stays usable and testable on its own.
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
