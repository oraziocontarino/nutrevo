/**
 * Adding a pet, or changing one: the same form.
 *
 * Validated with the contract's own `CreatePetRequestSchema`, the one the backend takes
 * the request with. Two things differ from the contract and both are about what a text
 * field is: the weight is **text** while it is typed (a number cannot hold «4,»), and
 * becomes the number the contract wants when the schema reads it; and the birth date is
 * written as precisely as the person knows it.
 *
 * **The birth is a fact.** `birthMode` says how the person knows it — the day, the
 * month, the year — or `approximate`, «more or less this old», or `null` while they have
 * not said yet (the field to write it in waits for that): «more or less» is turned into a
 * year or a month by `birthDateFromApproximateAge`, so what reaches the server is still
 * a calendar fact and never an age that would be wrong in two years.
 *
 * The drawing follows the species until somebody chooses one. The colour is part of
 * the form's value from the first day and has no control yet: it keeps the value the pet
 * has, or the default.
 *
 * A refused `422` lands under the field it is about; its entry is in the whitelist of
 * `api-client`. Nothing else here is `try/catch`: every other failure is the
 * middleware's.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  parseRequestBody,
  useCreatePetMutation,
  useUpdatePetMutation,
} from "@nutrevo/api-client";
import {
  birthDateFromApproximateAge,
  CreatePetRequestSchema,
  PetIconSchema,
  petAgeOn,
  SpeciesSchema,
  type Pet,
  type PetIconKey,
} from "@nutrevo/contracts";
import {
  birthDateInMode,
  birthModeOf,
  localDateOf,
  parseWeightInput,
  weightInputOf,
  type BirthMode,
} from "../pets/petInput.js";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";

/** The weight field: text on the way in, the contract's number on the way out. */
const WeightFieldSchema = z
  .string()
  .transform((text, ctx) => {
    const weight = parseWeightInput(text);
    if (Number.isNaN(weight)) {
      ctx.addIssue({
        code: "custom",
        message: "The weight must be a number, like 4,5",
      });
      return z.NEVER;
    }
    return weight;
  })
  .pipe(CreatePetRequestSchema.shape.weightKg);

const PetFormSchema = CreatePetRequestSchema.extend({
  species: z.enum(SpeciesSchema.options, { error: "Choose the species" }),
  weightKg: WeightFieldSchema,
});

type PetFormInput = z.input<typeof PetFormSchema>;
type PetFormOutput = z.output<typeof PetFormSchema>;

/** The body the generated endpoint takes, read off the endpoint itself. */
type CreatePetApiBody = Parameters<
  ReturnType<typeof useCreatePetMutation>[0]
>[0]["createPetRequest"];

/** The drawing a pet starts with, before the species says which. */
const DEFAULT_ICON = PetIconSchema.parse({ key: "paw_1", color: "brown" });

export interface PetFormOptions {
  /** The pet being changed. Absent means a new one. */
  pet?: Pet;
  onDone?: (pet: Pet) => void;
  /** The day an approximate age is counted back from. The local day when absent. */
  today?: string;
}

/** The form's starting values: the pet's, or an empty family member. */
function startingValues(pet: Pet | undefined): Partial<PetFormInput> {
  if (pet === undefined) {
    return {
      name: "",
      weightKg: "",
      birthDate: "",
      targets: [],
      icon: DEFAULT_ICON,
    };
  }
  return {
    name: pet.name,
    species: pet.species,
    birthDate: pet.birthDate,
    weightKg: weightInputOf(pet.weightKg),
    targets: pet.targets,
    icon: pet.icon,
  };
}

export function usePetForm(options: PetFormOptions = {}) {
  const { pet } = options;
  const today = options.today ?? localDateOf();

  const [createPet, { isLoading: isCreating }] = useCreatePetMutation();
  const [updatePet, { isLoading: isUpdating }] = useUpdatePetMutation();

  const {
    control,
    handleSubmit,
    formState,
    setError,
    setValue,
    getValues,
    reset,
  } = useForm<PetFormInput, unknown, PetFormOutput>({
    resolver: zodResolver(PetFormSchema),
    mode: "onBlur",
    defaultValues: startingValues(pet),
  });

  // A new pet starts with **no** choice: the person says what they know first, and
  // only then is there a field to write it in. A pet that exists starts from the
  // precision it was written with.
  const [birthMode, setBirthModeState] = useState<BirthMode | null>(
    pet === undefined ? null : birthModeOf(pet.birthDate),
  );
  const [approximateAge, setApproximateAgeState] = useState(() => {
    const age = pet === undefined ? null : petAgeOn(pet.birthDate, today);
    return { years: age?.years ?? 0, months: age?.months ?? 0 };
  });

  // The drawing follows the animal until somebody has chosen one, and a pet that
  // already exists has been chosen for.
  const iconChosen = useRef(pet !== undefined);
  const species = useWatch({ control, name: "species" });
  const icon = useWatch({ control, name: "icon" });

  useEffect(() => {
    if (species !== undefined && !iconChosen.current) {
      setValue("icon.key", species === "dog" ? "dog_1" : "cat_1");
    }
  }, [species, setValue]);

  const chooseIcon = useCallback(
    (key: PetIconKey) => {
      iconChosen.current = true;
      setValue("icon.key", key, { shouldDirty: true });
    },
    [setValue],
  );

  const setBirthMode = useCallback(
    (mode: BirthMode) => {
      setBirthModeState(mode);
      if (mode === "approximate") {
        // A date left from another choice would sit under a field that asks for
        // years: a fact nobody just said. It stays empty until the age is typed.
        setApproximateAgeState({ years: 0, months: 0 });
        setValue("birthDate", "", { shouldDirty: true });
        return;
      }
      setValue("birthDate", birthDateInMode(getValues("birthDate"), mode), {
        shouldDirty: true,
      });
    },
    [getValues, setValue],
  );

  const setApproximateAge = useCallback(
    (age: { years: number; months: number }) => {
      setApproximateAgeState(age);
      setValue("birthDate", birthDateFromApproximateAge(age, today), {
        shouldDirty: true,
        shouldValidate: formState.isSubmitted,
      });
    },
    [formState.isSubmitted, setValue, today],
  );

  const onSubmit = handleSubmit(async (values) => {
    // The values have been through the schema in the resolver and go through it again
    // here: `parseRequestBody` throws instead of letting a body the contract refuses
    // leave the client.
    const body = parseRequestBody<CreatePetApiBody>(
      CreatePetRequestSchema,
      values,
    );

    const result =
      pet === undefined
        ? await createPet({ createPetRequest: body })
        : await updatePet({ petId: pet.id, updatePetRequest: body });

    if ("error" in result) {
      applyValidationProblem(
        pet === undefined ? "createPet" : "updatePet",
        result.error,
        setError,
      );
      return;
    }

    reset(startingValues(result.data));
    options.onDone?.(result.data);
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    setValue,
    getValues,
    isEditing: pet !== undefined,
    isSubmitting: isCreating || isUpdating,
    birthMode,
    setBirthMode,
    approximateAge,
    setApproximateAge,
    /** The drawing the pet has now, for the picker to mark. */
    icon,
    chooseIcon,
  };
}
