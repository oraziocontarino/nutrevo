/**
 * What this installation can do. Public: the base query sends no token to
 * `getCapabilities`, because a screen reads it to decide what to draw.
 *
 * Nothing to enrich — it does not change while a page is open, and the rare
 * deployment that does change is met by the next page load.
 */
import { generatedCapabilitiesApi } from "../generated/capabilities";

export const capabilitiesApi = generatedCapabilitiesApi;

export const { useGetCapabilitiesQuery } = capabilitiesApi;
