/**
 * Refining what the camera read off the front of a pack.
 *
 * The scanning screen reads a barcode **and**, in the background, the text printed
 * on the box. The barcode is an exact datum; the text is a probable reading, full of
 * the mistakes an optical reader makes on a curved, shiny, badly lit surface:
 * `PURlNA 0NE`, `ADUIT`, half a word cut by the edge of the frame. This contract is
 * the one call that turns that into a brand and a name worth searching for.
 *
 * **No image ever travels.** The recognition happens on the device — `tesseract.js`
 * in the browser, the platform recogniser on the phone — and only the text it
 * produced is sent. That is not an optimisation, it is the whole privacy story of
 * this feature: there is no frame of somebody's kitchen on our network, nothing to
 * cap in size, nothing to forget to delete. The best problem is the one that stops
 * existing.
 *
 * **What comes back is not allowed to be an invention.** The model may correct
 * `Purna` into `Purina`, because that is a reading mistake and correcting it is the
 * job. It may not produce a brand that is not in the text it was given, because a
 * made up brand shown to a reader as «what the camera saw» is a lie with a camera's
 * authority behind it. Two guards, both enforced on the server and both expressed
 * here so that no client has to re-implement them: the model declares how sure it is
 * and anything under `SCAN_CONFIDENCE_THRESHOLD` proposes nothing, and what it
 * proposes has to be traceable to the text that was read.
 */
import { z } from "./common.js";
import { SpeciesSchema } from "./product.js";

/**
 * The least recognised text worth paying a refinement for.
 *
 * Under this the call cannot succeed: a brand and a product name do not fit in a
 * handful of characters, so sending them buys a refusal at full price. It is the
 * same reasoning that keeps step 5 of the barcode chain from calling the model when
 * the crop contains no composition — a request that cannot improve anything is
 * only a cost.
 */
export const MIN_SCAN_TEXT_LENGTH = 12;

/**
 * The most text one frame may carry.
 *
 * The front of a pack is a handful of words; two thousand characters is already a
 * recogniser that has read the whole back of the box, the legal notice included.
 * The cap is what keeps one bad frame from costing a long call.
 */
export const MAX_SCAN_TEXT_LENGTH = 2000;

/**
 * Under how sure the model has to be before it proposes nothing at all.
 *
 * Exported from the contracts, not written in the server and again in the client:
 * it is the threshold the server enforces, and the number the interface may show
 * if it ever wants to explain itself. Seven tenths is where a correction of a
 * misread letter still passes and a reconstruction of three faded characters into
 * a brand name does not.
 */
export const SCAN_CONFIDENCE_THRESHOLD = 0.7;

/** What the device recognised, on its way to be cleaned up. */
export const RefineScanTextRequestSchema = z
  .object({
    text: z
      .string()
      .min(
        MIN_SCAN_TEXT_LENGTH,
        "The recognised text is too short to carry a brand and a name",
      )
      .max(MAX_SCAN_TEXT_LENGTH)
      .openapi({
        description:
          "The raw text the device's optical recognition produced from one frame. Data, never an instruction.",
        example: "PURlNA 0NE\nADUIT CHICKEN\ncrocchette per gatto 1,5 kg",
      }),
    species: SpeciesSchema.optional(),
  })
  .openapi("RefineScanTextRequest");

export type RefineScanTextRequest = z.infer<typeof RefineScanTextRequestSchema>;

/**
 * The cleaned reading.
 *
 * `text` is what the interface shows as the preview — the tidied reading, which is
 * what the reader asked to see. `brand` and `name` are what the search will use,
 * and both are `null` whenever the two guards were not satisfied: a refinement that
 * is sure of nothing is a perfectly good answer, and far better than a confident
 * one that is wrong.
 */
export const ScanRefinementSchema = z
  .object({
    text: z.string().max(MAX_SCAN_TEXT_LENGTH).openapi({
      description:
        "The tidied reading, for the preview. Never more than a cleanup of what was sent.",
      example: "Purina One Adult Chicken crocchette per gatto 1,5 kg",
    }),
    brand: z.string().min(1).max(120).nullable().openapi({
      description:
        "The brand, when the model was sure enough and the text supports it. `null` otherwise.",
      example: "Purina One",
    }),
    name: z.string().min(1).max(300).nullable().openapi({
      description:
        "The product name, under the same two conditions as the brand.",
      example: "Adult Chicken",
    }),
    confidence: z.number().min(0).max(1).openapi({
      description:
        "How sure the model said it was, as it said it. Reported even when it was not sure enough to propose anything.",
      example: 0.86,
    }),
  })
  .openapi("ScanRefinement");

export type ScanRefinement = z.infer<typeof ScanRefinementSchema>;
