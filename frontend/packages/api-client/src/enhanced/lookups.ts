/**
 * The AI search for a product that is not in the catalogue yet.
 *
 * `getLookup` is the one reading the app repeats while the search is `pending`; the hook
 * that paces it lives in `business-logic`, not here. A choice that resolves registers a
 * product and its evaluation, so the catalogue is stale afterwards.
 */
import { generatedLookupsApi } from "../generated/lookups";
import { LIST_ID } from "./tags";

export const lookupsApi = generatedLookupsApi.enhanceEndpoints({
  endpoints: {
    // `createLookup` is deliberately not enriched. It is a mutation, so it cannot
    // *provide* the entry it creates, and there is no earlier `Lookup` entry to make
    // stale: a new search is a new id, and the app reads it with `getLookup`.
    getLookup: {
      providesTags: (_result, _error, arg) => [
        { type: "Lookup" as const, id: arg.lookupId },
      ],
    },
    selectLookupCandidate: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "Lookup" as const, id: arg.lookupId },
        { type: "Product" as const, id: LIST_ID },
      ],
    },
  },
});

export const {
  useCreateLookupMutation,
  useGetLookupQuery,
  useLazyGetLookupQuery,
  useSelectLookupCandidateMutation,
} = lookupsApi;
