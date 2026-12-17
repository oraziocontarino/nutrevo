/**
 * Tidying up what the camera read off a pack.
 *
 * Nothing to enrich: it is a mutation, it caches nothing and it invalidates
 * nothing. A refinement is about one frame of one moment, and the next frame asks
 * again — there is no «the refinement of this pack» to keep.
 *
 * What is worth saying here is what is **not** in this file: no image. The optical
 * recognition runs on the device, in the browser and on the phone alike, and only
 * the text it produced is ever sent.
 */
import { generatedScanApi } from "../generated/scan";

export const scanApi = generatedScanApi;

export const { useRefineScanTextMutation } = scanApi;
