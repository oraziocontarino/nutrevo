/**
 * What this installation can do, read once for the screens that draw by it.
 *
 * **Off until known.** While the answer is on its way, and when it never comes, every
 * capability reads `false`: a field drawn on a guess is a door that is seen and does
 * not open, and the opposite mistake — a field that shows up a moment late — costs
 * nothing. `isKnown` tells the two states apart for a screen that wants to.
 *
 * The values are the server's booleans, untouched. Nothing here names a provider,
 * because nothing in the answer does.
 */
import { useGetCapabilitiesQuery } from "@nutrevo/api-client";
import type { Capabilities } from "@nutrevo/contracts";

export interface CapabilitiesView extends Capabilities {
  /** Whether the server has answered. Every flag is `false` until it has. */
  isKnown: boolean;
}

const NOTHING: Capabilities = {
  pageReading: false,
  webSearch: false,
  textRefinement: false,
};

export function useCapabilities(): CapabilitiesView {
  const { data } = useGetCapabilitiesQuery();

  return data === undefined
    ? { ...NOTHING, isKnown: false }
    : { ...data, isKnown: true };
}
