/**
 * The pets of the family: the animals a signed in user keeps in their account.
 *
 * **The birth is a fact, not an age** (see `domain/pet.ts`): the stored value is a date
 * written `YYYY-MM-DD`, `YYYY-MM` or `YYYY`, whichever the person knows. The age is
 * computed from it by `petAgeOn`, the same pure function on every surface.
 *
 * **The icon is a reference, not an image**: a key among a few known ones and a coat
 * colour. Today the colour is chosen nowhere, but a document that already has it never
 * needs a migration the day the catalogue of breed icons arrives with its editable
 * coat. The colour is a *name* of a design-system token, not a free string: a colour
 * picked at will can be unreadable on the dark background, and contrast is a rule of
 * the project. `contracts` cannot import the design system, so the names are listed
 * here and a test of the web app checks that every one of them is a token.
 *
 * **The conditions are the `targets` the catalogue already filters on**, reused and not
 * copied: a pet with `neutered` is one step from «filter the products for my cat».
 */
import { birthDateProblem } from "../domain/pet.js";
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";
import { ProductTargetSchema, SpeciesSchema } from "./product.js";

/** The longest name of a pet. */
export const MAX_PET_NAME_LENGTH = 40;

/** The heaviest pet we accept, in kilograms. */
export const MAX_PET_WEIGHT_KG = 120;

/** The icons that exist. Today three placeholders; later one per breed. */
export const PET_ICON_KEYS = ["dog_1", "cat_1", "paw_1"] as const;

export const PetIconKeySchema = z.enum(PET_ICON_KEYS).openapi("PetIconKey", {
  description:
    "Which drawing stands for the pet. A key, never an image: the drawings live in the apps",
  example: "cat_1",
});

export type PetIconKey = z.infer<typeof PetIconKeySchema>;

/** The coat colours, by the name of the design-system token that paints them. */
export const PET_COAT_COLORS = [
  "black",
  "white",
  "grey",
  "brown",
  "ginger",
  "cream",
] as const;

export const PetCoatColorSchema = z
  .enum(PET_COAT_COLORS)
  .openapi("PetCoatColor", {
    description:
      "The coat colour of the drawing, by the name of a design-system token. Never a free colour",
    example: "ginger",
  });

export type PetCoatColor = z.infer<typeof PetCoatColorSchema>;

/** The icon of a pet: which drawing and in which coat. */
export const PetIconSchema = z
  .object({ key: PetIconKeySchema, color: PetCoatColorSchema })
  .openapi("PetIcon");

export type PetIcon = z.infer<typeof PetIconSchema>;

/** The shape of a birth date, before the calendar is asked. */
const BirthDateShapeSchema = z
  .string()
  .regex(
    /^\d{4}(-\d{2}(-\d{2})?)?$/,
    "The birth date is YYYY-MM-DD, YYYY-MM or YYYY",
  );

/** The farthest time zone is UTC+14. */
const FARTHEST_OFFSET_MS = 14 * 60 * 60 * 1000;

/**
 * The latest «today» anywhere on the planet, as `YYYY-MM-DD`. The only impure line of
 * the contracts, and deliberately generous: the server does not know the time zone of
 * the person, and refusing a birth date that is today where they stand is worse than
 * accepting one that is a few hours ahead of them.
 */
function today(): string {
  return new Date(Date.now() + FARTHEST_OFFSET_MS).toISOString().slice(0, 10);
}

/** A birth date that is a calendar fact, with nothing said about the clock. */
const StoredBirthDateSchema = BirthDateShapeSchema.refine(
  (value) => birthDateProblem(value, "9999-12-31") !== "malformed",
  "The birth date is not a day of the calendar",
).openapi({
  description:
    "When the pet was born, as precisely as the person knows: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. The age is computed from it, never stored",
  example: "2019-05-14",
});

/** What a person may write: a calendar fact, not in the future, not older than forty years. */
const BirthDateInputSchema = BirthDateShapeSchema.superRefine((value, ctx) => {
  const problem = birthDateProblem(value, today());
  if (problem === "malformed") {
    ctx.addIssue({
      code: "custom",
      message: "The birth date is not a day of the calendar",
    });
  } else if (problem === "future") {
    ctx.addIssue({
      code: "custom",
      message: "The birth date cannot be in the future",
    });
  } else if (problem === "too_old") {
    ctx.addIssue({
      code: "custom",
      message: "A pet is not older than forty years: check the year",
    });
  }
});

const NameSchema = z
  .string()
  .trim()
  .min(1, "The name is required")
  .max(
    MAX_PET_NAME_LENGTH,
    `The name is at most ${String(MAX_PET_NAME_LENGTH)} characters`,
  );

const WeightSchema = z
  .number()
  .positive("The weight must be more than zero")
  .max(
    MAX_PET_WEIGHT_KG,
    `The weight is at most ${String(MAX_PET_WEIGHT_KG)} kg`,
  )
  .openapi({ description: "Weight in kilograms", example: 4.2 });

const TargetsSchema = z
  .array(ProductTargetSchema)
  .refine(
    (targets) => new Set(targets).size === targets.length,
    "Each condition can be listed once",
  )
  .openapi({
    description:
      "Food related conditions of the pet, from the same list the catalogue filters on. Empty means none declared",
  });

/** What the client sends to add a pet, or to replace one. */
export const CreatePetRequestSchema = z
  .object({
    name: NameSchema.openapi({ example: "Briciola" }),
    species: SpeciesSchema,
    birthDate: BirthDateInputSchema.openapi({
      description:
        "When the pet was born, as precisely as the person knows: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. Not in the future",
      example: "2019-05-14",
    }),
    weightKg: WeightSchema,
    targets: TargetsSchema,
    icon: PetIconSchema,
  })
  .openapi("CreatePetRequest");

export type CreatePetRequest = z.infer<typeof CreatePetRequestSchema>;

/** The whole pet as the user would have it from now on: the body replaces the document. */
export const UpdatePetRequestSchema =
  CreatePetRequestSchema.openapi("UpdatePetRequest");

export type UpdatePetRequest = z.infer<typeof UpdatePetRequestSchema>;

/** A pet of the family. The owner is never part of it: it is the caller, always. */
export const PetSchema = z
  .object({
    id: IdSchema,
    name: NameSchema,
    species: SpeciesSchema,
    birthDate: StoredBirthDateSchema,
    weightKg: WeightSchema,
    targets: TargetsSchema,
    icon: PetIconSchema,
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .openapi("Pet");

export type Pet = z.infer<typeof PetSchema>;

/** Every pet of the user. A family is small, so the list is not paginated. */
export const ListPetsResponseSchema = z
  .object({ items: z.array(PetSchema) })
  .openapi("ListPetsResponse");

export type ListPetsResponse = z.infer<typeof ListPetsResponseSchema>;

/** The pet named in the path. */
export const PetPathParamsSchema = z
  .object({ petId: IdSchema })
  .openapi("PetPathParams");

export type PetPathParams = z.infer<typeof PetPathParamsSchema>;
