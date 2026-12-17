/**
 * What this installation can do, as booleans and nothing else.
 *
 * A screen asks before it draws: a field that cannot work is not shown, because a door
 * that is seen and does not open is a nuisance. So the answer is public, and so it
 * is bare. Every name says **a capability, never an implementation** — `pageReading`,
 * not the name of a model — and no value is anything but a boolean: who provides it,
 * with which model and which key stays in the administration panel, where it lives.
 */
import { z } from "./common.js";

export const CapabilitiesSchema = z
  .object({
    pageReading: z.boolean().openapi({
      description:
        "Whether the address of a product page can be read into a draft",
    }),
    webSearch: z.boolean().openapi({
      description:
        "Whether a product the catalogue does not know is looked for on the web",
    }),
    textRefinement: z.boolean().openapi({
      description:
        "Whether the text the camera reads off a pack can be tidied into a brand and a name",
    }),
  })
  .strict()
  .openapi("Capabilities", {
    description:
      "What this installation is able to do. Booleans only: never a provider, a model or a key",
  });

export type Capabilities = z.infer<typeof CapabilitiesSchema>;
