// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listPets: build.query<ListPetsApiResponse, ListPetsApiArg>({
      query: () => ({ url: `/api/pets` }),
    }),
    createPet: build.mutation<CreatePetApiResponse, CreatePetApiArg>({
      query: (queryArg) => ({
        url: `/api/pets`,
        method: "POST",
        body: queryArg.createPetRequest,
      }),
    }),
    deletePet: build.mutation<DeletePetApiResponse, DeletePetApiArg>({
      query: (queryArg) => ({
        url: `/api/pets/${queryArg.petId}`,
        method: "DELETE",
      }),
    }),
    getPet: build.query<GetPetApiResponse, GetPetApiArg>({
      query: (queryArg) => ({ url: `/api/pets/${queryArg.petId}` }),
    }),
    updatePet: build.mutation<UpdatePetApiResponse, UpdatePetApiArg>({
      query: (queryArg) => ({
        url: `/api/pets/${queryArg.petId}`,
        method: "PUT",
        body: queryArg.updatePetRequest,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedPetsApi };
export type ListPetsApiResponse =
  /** status 200 Every pet of the user, oldest first */ ListPetsResponse;
export type ListPetsApiArg = void;
export type CreatePetApiResponse = /** status 201 The pet that was added */ Pet;
export type CreatePetApiArg = {
  /** The pet to add */
  createPetRequest: CreatePetRequest;
};
export type DeletePetApiResponse = unknown;
export type DeletePetApiArg = {
  /** Public identifier of a resource */
  petId: Id;
};
export type GetPetApiResponse = /** status 200 The pet */ Pet;
export type GetPetApiArg = {
  /** Public identifier of a resource */
  petId: Id;
};
export type UpdatePetApiResponse = /** status 200 The pet as it is now */ Pet;
export type UpdatePetApiArg = {
  /** Public identifier of a resource */
  petId: Id;
  /** The pet as it should be from now on */
  updatePetRequest: UpdatePetRequest;
};
export type IsoDateTime = string;
export type PetCoatColor =
  "black" | "white" | "grey" | "brown" | "ginger" | "cream";
export type PetIconKey = "dog_1" | "cat_1" | "paw_1";
export type PetIcon = {
  color: PetCoatColor;
  key: PetIconKey;
};
export type Id = string;
export type Species = "dog" | "cat";
export type ProductTarget =
  | "neutered"
  | "weight_control"
  | "sensitive_digestion"
  | "hairball"
  | "indoor"
  | "hypoallergenic"
  | "joint_support";
export type Pet = {
  /** When the pet was born, as precisely as the person knows: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. The age is computed from it, never stored */
  birthDate: string;
  createdAt: IsoDateTime;
  icon: PetIcon;
  id: Id;
  name: string;
  species: Species;
  /** Food related conditions of the pet, from the same list the catalogue filters on. Empty means none declared */
  targets: ProductTarget[];
  updatedAt: IsoDateTime;
  /** Weight in kilograms */
  weightKg: number;
};
export type ListPetsResponse = {
  items: Pet[];
};
export type ProblemCode =
  | "validation_failed"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "session_expired"
  | "email_taken"
  | "reset_token_invalid"
  | "reset_token_expired"
  | "wrong_password"
  | "oauth_state_invalid"
  | "oauth_provider_unavailable"
  | "oauth_provider_not_enabled"
  | "not_found"
  | "product_not_found"
  | "evaluation_not_found"
  | "lookup_not_found"
  | "lookup_expired"
  | "review_edit_not_found"
  | "review_edit_not_pending"
  | "product_report_not_found"
  | "product_report_not_open"
  | "product_report_limit_reached"
  | "ranking_not_found"
  | "favorite_already_exists"
  | "history_entry_not_found"
  | "pet_not_found"
  | "conflict"
  | "duplicate_product"
  | "rate_limited"
  | "payload_too_large"
  | "ai_unavailable"
  | "ai_invalid_response"
  | "backend_unavailable"
  | "internal_error";
export type Problem = {
  code: ProblemCode;
  /** Human readable explanation of this one occurrence. Never holds internal messages, exceptions or stack traces. */
  detail?: string;
  /** URI reference of the occurrence, usually the request path */
  instance?: string;
  /** The HTTP status code, repeated inside the body */
  status: number;
  /** Short, human readable summary of the problem type */
  title: string;
  /** Identifier of the request, to find it again in the logs */
  traceId?: string;
  /** URI reference that identifies the problem type */
  type: string;
};
export type ValidationMessageParams = {
  maximum?: number;
  minimum?: number;
};
export type ValidationIssue = {
  /** Machine readable reason: the Zod issue code or a domain rule */
  code: string;
  /** English, written by Zod, for a log and for a developer. NEVER shown to a person: the sentence comes from `key` through the dictionary of the client. */
  debugMessage: string;
  /** Stable key of the message to show under the field, from `VALIDATION_MESSAGE_KEYS`. The sentence is the client's. A key the client does not know becomes a generic one. */
  key: string;
  params: ValidationMessageParams;
  /** Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`. */
  path: string;
};
export type ValidationProblem = Problem & {
  code?: "validation_failed";
  issues: ValidationIssue[];
};
export type CreatePetRequest = {
  /** When the pet was born, as precisely as the person knows: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. Not in the future */
  birthDate: string;
  icon: PetIcon;
  name: string;
  species: Species;
  /** Food related conditions of the pet, from the same list the catalogue filters on. Empty means none declared */
  targets: ProductTarget[];
  /** Weight in kilograms */
  weightKg: number;
};
export type UpdatePetRequest = {
  /** When the pet was born, as precisely as the person knows: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. Not in the future */
  birthDate: string;
  icon: PetIcon;
  name: string;
  species: Species;
  /** Food related conditions of the pet, from the same list the catalogue filters on. Empty means none declared */
  targets: ProductTarget[];
  /** Weight in kilograms */
  weightKg: number;
};
export const {
  useListPetsQuery,
  useLazyListPetsQuery,
  useCreatePetMutation,
  useDeletePetMutation,
  useGetPetQuery,
  useLazyGetPetQuery,
  useUpdatePetMutation,
} = injectedRtkApi;
