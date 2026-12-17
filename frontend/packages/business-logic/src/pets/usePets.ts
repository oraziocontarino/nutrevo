/**
 * The animals of the family, and the way to take one out.
 *
 * The list is server data and stays in the RTK Query cache. What this hook adds is what
 * the cache cannot know: the age of each pet **on the day it is read** — computed from
 * the birth date with the pure function of the contracts, never stored — and the
 * confirmation that comes before a removal.
 *
 * `removal` is the whole conversation: `ask` names the pet, the screen shows a
 * `ConfirmDialog` that says what will happen to it, `confirm` deletes, `cancel` forgets.
 * A removal never starts without having been asked, so a screen cannot skip the question
 * by forgetting to draw it.
 */
import { useCallback, useMemo, useState } from "react";
import { useDeletePetMutation, useListPetsQuery } from "@nutrevo/api-client";
import { petAgeOn, type Pet, type PetAge } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";
import { localDateOf } from "./petInput.js";

export interface PetsOptions {
  /**
   * Don't ask at all. `/api/pets` is private: asked while nobody is signed in it
   * answers 401, which the client reads as an expired session. A guest never reaches
   * this hook, and whoever mounts it outside a guarded screen passes
   * `skip: !isAuthenticated`.
   */
  skip?: boolean;
  /** The day the ages are counted on, `YYYY-MM-DD`. The local day when absent. */
  today?: string;
}

/** A pet and its age today. `age` is `null` only for a date that is in the future. */
export interface PetView {
  readonly pet: Pet;
  readonly age: PetAge | null;
}

export interface PetRemoval {
  /** The pet the person is being asked about, if any. */
  target: Pet | undefined;
  ask: (petId: string) => void;
  cancel: () => void;
  confirm: () => Promise<void>;
  isPending: boolean;
}

export interface Pets {
  pets: PetView[];
  /** The server answered and the family is empty: a situation, not an error. */
  isEmpty: boolean;
  isLoading: boolean;
  error: QueryError | undefined;
  removal: PetRemoval;
}

export function usePets(options: PetsOptions = {}): Pets {
  const { data, isLoading, error } = useListPetsQuery(undefined, {
    skip: options.skip ?? false,
  });
  const [deletePet, { isLoading: isRemoving }] = useDeletePetMutation();
  const [targetId, setTargetId] = useState<string | undefined>(undefined);

  const today = options.today ?? localDateOf();

  const pets = useMemo(
    () =>
      (data?.items ?? []).map((pet) => ({
        pet,
        age: petAgeOn(pet.birthDate, today),
      })),
    [data, today],
  );

  const target = useMemo(
    () => pets.find((view) => view.pet.id === targetId)?.pet,
    [pets, targetId],
  );

  const ask = useCallback((petId: string) => {
    setTargetId(petId);
  }, []);

  const cancel = useCallback(() => {
    setTargetId(undefined);
  }, []);

  const confirm = useCallback(async () => {
    if (target === undefined) {
      return;
    }
    // `pet_not_found` on this endpoint is whitelisted: a pet that is already gone is
    // what the person asked for, and the list reads again either way.
    await deletePet({ petId: target.id });
    setTargetId(undefined);
  }, [deletePet, target]);

  return {
    pets,
    isEmpty: data !== undefined && data.items.length === 0,
    isLoading,
    error,
    removal: { target, ask, cancel, confirm, isPending: isRemoving },
  };
}
