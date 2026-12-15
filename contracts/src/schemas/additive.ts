/**
 * An additive, as an entity of its own.
 *
 * It is not a string inside an evaluation: the user opens a card on it, the dietary
 * preferences point at its risk (`avoidAdditiveRiskAbove`), and the backend stores
 * additives on their own. That is why it has a file of its own.
 *
 * `name` is the label as the package prints it — data, not a translation. What *is* a
 * translation stays behind `descriptionKey`.
 */
import { SourceRefSchema } from "./product.js";
import { z } from "./common.js";

/** How risky an additive is held to be. */
export const AdditiveRiskSchema = z
  .enum(["none", "limited", "moderate", "high"])
  .openapi("AdditiveRisk", {
    description: "How risky the additive is held to be, which is also its dot",
    example: "limited",
  });

export type AdditiveRisk = z.infer<typeof AdditiveRiskSchema>;

/** The risks from the least to the most worrying, for comparing two of them. */
export const ADDITIVE_RISK_ORDER = [
  "none",
  "limited",
  "moderate",
  "high",
] as const;

/** What the additive is there for. */
export const AdditiveCategorySchema = z
  .enum([
    "flavour",
    "colour",
    "preservative",
    "antioxidant",
    "emulsifier",
    "sweetener",
    "thickener",
    "other",
  ])
  .openapi("AdditiveCategory", {
    description: "What the additive is there for, shown as a tag on its card",
    example: "flavour",
  });

export type AdditiveCategory = z.infer<typeof AdditiveCategorySchema>;

/** An additive, with the card the user opens on it. */
export const AdditiveSchema = z
  .object({
    code: z.string().min(1).openapi({
      description:
        "Stable identifier: the E number when there is one, otherwise a slug of the label (`e320`, `artificial_flavour`)",
      example: "e320",
    }),
    name: z.string().min(1).openapi({
      description: "The additive as the package names it",
      example: "BHA",
    }),
    category: AdditiveCategorySchema,
    risk: AdditiveRiskSchema,
    descriptionKey: z.string().min(1).openapi({
      description:
        "Stable key of the description, such as `additive.e320`. A key, never the sentence.",
      example: "additive.e320",
    }),
    sources: z
      .array(SourceRefSchema)
      .optional()
      .openapi({ description: "Where the risk assessment comes from" }),
  })
  .openapi("Additive");

export type Additive = z.infer<typeof AdditiveSchema>;
