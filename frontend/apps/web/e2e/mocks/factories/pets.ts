/**
 * The pets of the family: every one is server data, read through the mocks.
 */
import type { Pet } from "@nutrevo/contracts";

export function aPet(overrides: Partial<Pet> = {}): Pet {
  return {
    id: "pet-1",
    name: "Briciola",
    species: "cat",
    birthDate: "2019-05-14",
    weightKg: 4.2,
    targets: ["neutered"],
    icon: { key: "cat_1", color: "ginger" },
    createdAt: "2026-03-16T09:30:00.000Z",
    updatedAt: "2026-03-16T09:30:00.000Z",
    ...overrides,
  };
}
