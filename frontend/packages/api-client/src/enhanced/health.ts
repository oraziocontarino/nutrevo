/**
 * Whether the service is alive. Public: the base query sends no token to `getHealth`.
 *
 * Nothing to enrich — there is no cache to invalidate — but it goes through `enhanced/`
 * all the same, so that a component has exactly one place to import a hook from.
 */
import { generatedHealthApi } from "../generated/health";

export const healthApi = generatedHealthApi;

export const { useGetHealthQuery, useLazyGetHealthQuery } = healthApi;
