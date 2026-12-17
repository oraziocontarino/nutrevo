/**
 * The pets of the family: that each one is its owner's and nobody else's, that the
 * contract's rules are enforced at the door, and that what is stored comes back whole.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ListPetsResponseSchema,
  PetSchema,
  ProblemSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { signIn, type SignedIn } from "../test/auth.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

/** A pet the contract accepts, to be spoiled one field at a time. */
function aPet(overrides: Record<string, unknown> = {}) {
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

async function add(caller: SignedIn, overrides: Record<string, unknown> = {}) {
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/pets",
    headers: caller.headers,
    payload: aPet(overrides),
  });
  expect(response.statusCode).toBe(201);
  return PetSchema.parse(response.json());
}

describe("authentication", () => {
  it.each([
    ["GET", "/api/pets"],
    ["POST", "/api/pets"],
    ["GET", "/api/pets/6710f2b1c8a4e2b9d1f0a3c7"],
    ["PUT", "/api/pets/6710f2b1c8a4e2b9d1f0a3c7"],
    ["DELETE", "/api/pets/6710f2b1c8a4e2b9d1f0a3c7"],
  ] as const)("%s %s answers 401 without a token", async (method, url) => {
    const response = await harness.app.inject({ method, url });

    expect(response.statusCode).toBe(401);
    expect(ProblemSchema.parse(response.json()).code).toBe("unauthorized");
  });
});

describe("the life of a pet", () => {
  it("adds one, reads it back, lists it, changes it and removes it", async () => {
    const caller = await signIn(harness.app);
    const created = await add(caller);

    expect(created).toMatchObject({
      name: "Briciola",
      birthDate: "2019-05-14",
      icon: { key: "cat_1", color: "ginger" },
      targets: ["neutered", "indoor"],
    });

    const one = await harness.app.inject({
      method: "GET",
      url: `/api/pets/${created.id}`,
      headers: caller.headers,
    });
    expect(PetSchema.parse(one.json()).id).toBe(created.id);

    const listed = await harness.app.inject({
      method: "GET",
      url: "/api/pets",
      headers: caller.headers,
    });
    expect(ListPetsResponseSchema.parse(listed.json()).items).toHaveLength(1);

    const updated = await harness.app.inject({
      method: "PUT",
      url: `/api/pets/${created.id}`,
      headers: caller.headers,
      payload: aPet({ name: "Briciolina", weightKg: 4.6, targets: [] }),
    });
    expect(updated.statusCode).toBe(200);
    const pet = PetSchema.parse(updated.json());
    expect(pet).toMatchObject({
      id: created.id,
      name: "Briciolina",
      weightKg: 4.6,
      targets: [],
      createdAt: created.createdAt,
    });
    expect(pet.updatedAt >= created.updatedAt).toBe(true);

    const removed = await harness.app.inject({
      method: "DELETE",
      url: `/api/pets/${created.id}`,
      headers: caller.headers,
    });
    expect(removed.statusCode).toBe(204);

    const empty = await harness.app.inject({
      method: "GET",
      url: "/api/pets",
      headers: caller.headers,
    });
    expect(ListPetsResponseSchema.parse(empty.json()).items).toEqual([]);
  });

  it("lists the oldest member of the family first", async () => {
    const caller = await signIn(harness.app);
    await add(caller, { name: "Primo" });
    await add(caller, { name: "Secondo" });

    const listed = await harness.app.inject({
      method: "GET",
      url: "/api/pets",
      headers: caller.headers,
    });

    expect(
      ListPetsResponseSchema.parse(listed.json()).items.map((p) => p.name),
    ).toEqual(["Primo", "Secondo"]);
  });

  it("never lets the owner out in the body", async () => {
    const caller = await signIn(harness.app);
    const created = await add(caller);

    expect(Object.keys(created)).not.toContain("userId");
    expect(Object.keys(created)).not.toContain("_id");
  });

  it("trims the name it stores", async () => {
    const caller = await signIn(harness.app);

    expect((await add(caller, { name: "  Briciola  " })).name).toBe("Briciola");
  });
});

describe("a pet belongs to one person", () => {
  it("keeps one user's pets out of another's list", async () => {
    const mine = await signIn(harness.app, { email: "sara@example.com" });
    const theirs = await signIn(harness.app, { email: "luca@example.com" });
    await add(mine);

    const listed = await harness.app.inject({
      method: "GET",
      url: "/api/pets",
      headers: theirs.headers,
    });

    expect(ListPetsResponseSchema.parse(listed.json()).items).toEqual([]);
  });

  it.each([
    ["GET", undefined],
    ["PUT", aPet({ name: "Rubato" })],
    ["DELETE", undefined],
  ] as const)(
    "answers 404 pet_not_found, and not 403, to %s on somebody else's pet",
    async (method, payload) => {
      const mine = await signIn(harness.app, { email: "sara@example.com" });
      const theirs = await signIn(harness.app, { email: "luca@example.com" });
      const pet = await add(mine);

      const response = await harness.app.inject({
        method,
        url: `/api/pets/${pet.id}`,
        headers: theirs.headers,
        ...(payload === undefined ? {} : { payload }),
      });

      expect(response.statusCode).toBe(404);
      expect(ProblemSchema.parse(response.json()).code).toBe("pet_not_found");

      // And nothing of it happened: the owner still has the pet, untouched.
      const still = await harness.app.inject({
        method: "GET",
        url: `/api/pets/${pet.id}`,
        headers: mine.headers,
      });
      expect(PetSchema.parse(still.json()).name).toBe("Briciola");
    },
  );

  it("answers the same 404 for an identifier that is not one", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/pets/not-an-id",
      headers: caller.headers,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("pet_not_found");
  });
});

describe("what the door refuses", () => {
  async function refused(overrides: Record<string, unknown>) {
    const caller = await signIn(harness.app);
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/pets",
      headers: caller.headers,
      payload: aPet(overrides),
    });

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    expect(await harness.app.repositories.pets.count()).toBe(0);
    return problem.issues.map((issue) => issue.path);
  }

  it("a target that is not one the catalogue filters on", async () => {
    expect(await refused({ targets: ["neutered", "vegan"] })).toContain(
      "targets.1",
    );
  });

  it("a birth date in the future", async () => {
    expect(await refused({ birthDate: "2999-01-01" })).toContain("birthDate");
  });

  it("a colour that is not a coat colour", async () => {
    expect(
      await refused({ icon: { key: "cat_1", color: "#ff00ff" } }),
    ).toContain("icon.color");
  });

  it("refuses the same on an update, and keeps the old pet", async () => {
    const caller = await signIn(harness.app);
    const pet = await add(caller);

    const response = await harness.app.inject({
      method: "PUT",
      url: `/api/pets/${pet.id}`,
      headers: caller.headers,
      payload: aPet({ targets: ["vegan"] }),
    });

    expect(response.statusCode).toBe(422);
    const still = await harness.app.inject({
      method: "GET",
      url: `/api/pets/${pet.id}`,
      headers: caller.headers,
    });
    expect(PetSchema.parse(still.json()).targets).toEqual([
      "neutered",
      "indoor",
    ]);
  });
});
