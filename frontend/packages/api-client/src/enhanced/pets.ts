/**
 * The pets of the signed in user.
 *
 * Server data, kept in the RTK Query cache and nowhere else: a write makes the list
 * stale and the screen reads it again, so no screen calls `refetch()` by hand.
 */
import { generatedPetsApi } from "../generated/pets";
import { LIST_ID } from "./tags";

export const petsApi = generatedPetsApi.enhanceEndpoints({
  endpoints: {
    listPets: {
      providesTags: (result) => [
        { type: "Pet" as const, id: LIST_ID },
        ...(result?.items ?? []).map((pet) => ({
          type: "Pet" as const,
          id: pet.id,
        })),
      ],
    },
    getPet: {
      providesTags: (_result, _error, arg) => [
        { type: "Pet" as const, id: arg.petId },
      ],
    },
    createPet: {
      invalidatesTags: [{ type: "Pet", id: LIST_ID }],
    },
    updatePet: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "Pet" as const, id: LIST_ID },
        { type: "Pet" as const, id: arg.petId },
      ],
    },
    deletePet: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "Pet" as const, id: LIST_ID },
        { type: "Pet" as const, id: arg.petId },
      ],
    },
  },
});

export const {
  useListPetsQuery,
  useLazyListPetsQuery,
  useGetPetQuery,
  useCreatePetMutation,
  useUpdatePetMutation,
  useDeletePetMutation,
} = petsApi;
