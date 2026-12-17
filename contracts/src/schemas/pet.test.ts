/**
 * The pet of the family: what the contract accepts and what it refuses.
 *
 * The clock is faked, because the one rule that needs it — a birth date cannot be in the
 * future — would otherwise be green today and red on another day.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProductTargetSchema } from "./product.js";
import {
  CreatePetRequestSchema,
  PET_COAT_COLORS,
  PET_ICON_KEYS,
  PetSchema,
  UpdatePetRequestSchema,
} from "./pet.js";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T10:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

/** A request the contract accepts, to be spoiled one field at a time. */
function aRequest(overrides: Record<string, unknown> = {}) {
  return {
    name: "Briciola",
    species: "cat",
    birthDate: "2019-05-14",
    weightKg: 4.2,
    targets: ["neutered", "indoor"],
    icon: { key: "cat_1", color: "ginger" },
    ...overrides,
  };
}

/** The first message the schema gives for a request, or `undefined` when it passes. */
function firstIssue(
  input: unknown,
): { path: string; message: string } | undefined {
  const result = CreatePetRequestSchema.safeParse(input);
  const issue = result.success ? undefined : result.error.issues[0];
  return issue === undefined
    ? undefined
    : { path: issue.path.join("."), message: issue.message };
}

describe("a pet request", () => {
  it("accepts a complete one", () => {
    expect(CreatePetRequestSchema.safeParse(aRequest()).success).toBe(true);
  });

  it("accepts a pet with nothing to declare and only the year of birth", () => {
    expect(
      CreatePetRequestSchema.safeParse(
        aRequest({ targets: [], birthDate: "2019" }),
      ).success,
    ).toBe(true);
  });

  it("refuses a name that is empty or only spaces", () => {
    expect(firstIssue(aRequest({ name: "   " }))?.path).toBe("name");
  });

  it("refuses an animal the domain does not know", () => {
    expect(firstIssue(aRequest({ species: "hamster" }))?.path).toBe("species");
  });

  it("refuses a target that is not one the catalogue filters on", () => {
    expect(firstIssue(aRequest({ targets: ["neutered", "vegan"] }))?.path).toBe(
      "targets.1",
    );
  });

  it("refuses the same target twice", () => {
    expect(firstIssue(aRequest({ targets: ["indoor", "indoor"] }))?.path).toBe(
      "targets",
    );
  });

  it.each([0, -1, 150.5, Number.NaN])("refuses the weight %s", (weightKg) => {
    expect(firstIssue(aRequest({ weightKg }))?.path).toBe("weightKg");
  });

  it("refuses a birth date in the future", () => {
    expect(firstIssue(aRequest({ birthDate: "2026-12-19" }))).toMatchObject({
      path: "birthDate",
    });
    expect(firstIssue(aRequest({ birthDate: "2027" }))?.path).toBe("birthDate");
  });

  it("lets the day be «today» wherever the person is on the planet", () => {
    // At 10:00 UTC it is already the 18th in the farthest time zone (UTC+14): refusing
    // «2026-12-18» would tell somebody in Kiritimati that their pet is from the future.
    expect(firstIssue(aRequest({ birthDate: "2026-12-18" }))).toBeUndefined();
  });

  it("accepts today, this month and this year", () => {
    for (const birthDate of ["2026-12-17", "2026-12", "2026"]) {
      expect(firstIssue(aRequest({ birthDate }))).toBeUndefined();
    }
  });

  it("refuses a day the calendar does not have", () => {
    expect(firstIssue(aRequest({ birthDate: "2021-02-29" }))?.path).toBe(
      "birthDate",
    );
  });

  it("refuses a pet of more than forty years", () => {
    expect(firstIssue(aRequest({ birthDate: "1980" }))?.path).toBe("birthDate");
  });

  it("refuses an icon that is not one of the known ones", () => {
    expect(
      firstIssue(aRequest({ icon: { key: "dragon_1", color: "ginger" } }))
        ?.path,
    ).toBe("icon.key");
  });

  it("refuses a colour that is not a coat colour of the design system", () => {
    expect(
      firstIssue(aRequest({ icon: { key: "cat_1", color: "#ff00ff" } }))?.path,
    ).toBe("icon.color");
  });

  it("refuses an icon with no colour: the colour is part of the shape from day one", () => {
    expect(firstIssue(aRequest({ icon: { key: "cat_1" } }))?.path).toBe(
      "icon.color",
    );
  });

  it("an update takes the same body as a creation", () => {
    expect(UpdatePetRequestSchema.safeParse(aRequest()).success).toBe(true);
    expect(
      UpdatePetRequestSchema.safeParse(aRequest({ name: "" })).success,
    ).toBe(false);
  });
});

describe("a stored pet", () => {
  it("carries the identifier and the two instants, and no user", () => {
    const pet = PetSchema.parse({
      ...aRequest(),
      id: "6710f2b1c8a4e2b9d1f0a3c7",
      createdAt: "2026-12-17T10:00:00.000Z",
      updatedAt: "2026-12-17T10:00:00.000Z",
    });

    expect(Object.keys(pet).sort()).toEqual(
      [
        "birthDate",
        "createdAt",
        "icon",
        "id",
        "name",
        "species",
        "targets",
        "updatedAt",
        "weightKg",
      ].sort(),
    );
  });

  it("does not apply the clock rules to what is already stored", () => {
    // A pet accepted at 39 years old is not wrong at 41: the age rule guards the
    // request, not the document, or the day a pet gets old the whole list would fail.
    expect(
      PetSchema.safeParse({
        ...aRequest({ birthDate: "1986-12-17" }),
        id: "x",
        createdAt: "2026-12-17T10:00:00.000Z",
        updatedAt: "2026-12-17T10:00:00.000Z",
      }).success,
    ).toBe(true);
    vi.setSystemTime(new Date("2028-01-01T00:00:00.000Z"));
    expect(
      PetSchema.safeParse({
        ...aRequest({ birthDate: "1986-12-17" }),
        id: "x",
        createdAt: "2026-12-17T10:00:00.000Z",
        updatedAt: "2026-12-17T10:00:00.000Z",
      }).success,
    ).toBe(true);
  });
});

describe("the lists the contract fixes", () => {
  it("the targets of a pet are exactly the targets of a product", () => {
    // The enum is reused, not copied: a target added to the catalogue is a target a pet
    // can have, with no second place to remember.
    expect(CreatePetRequestSchema.shape.targets.element.options).toEqual(
      ProductTargetSchema.options,
    );
  });

  it("names three icons and a handful of coat colours", () => {
    expect(PET_ICON_KEYS).toEqual(["dog_1", "cat_1", "paw_1"]);
    expect(PET_COAT_COLORS.length).toBeGreaterThanOrEqual(5);
  });
});
