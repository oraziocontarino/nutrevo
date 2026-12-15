/**
 * The animal the reader saved in their dietary preferences, applied to an empty
 * filter bar — once, out loud, and revocably.
 *
 * Three rules hold this together, and all three were paid for:
 *
 *  1. **An explicit intention always beats an inferred one.** The suggestion is
 *     applied only when the filters are completely empty. A link that carries
 *     `?species=dog` — or a route that does — is somebody saying what they want,
 *     and no preference overrules it.
 *  2. **Once.** The preferences arrive asynchronously; without a latch the hook
 *     would re-apply the species every time the reader cleared the bar by hand,
 *     which is a filter that cannot be removed.
 *  3. **Out loud.** `isApplied` is what the screen draws the «Filtrato per …,
 *     dalle tue preferenze» line from. Applying a filter in silence is worse than
 *     not applying it: missing results get blamed on the application.
 *
 * The hook knows neither the URL nor the navigator: like `useProductFilters` it
 * takes the filters as they are and a function that writes the next ones. The
 * second argument of `onApply` is `replace`: nobody pressed anything, so this must
 * not become a step the back button has to walk through before leaving the screen.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Species } from "@nutrevo/contracts";
import { useDietaryPreferences } from "../me/useDietaryPreferences.js";
import { useSession } from "../session/useSession.js";
import {
  isEmptyProductFilters,
  type ProductFilters,
} from "./productFilters.js";

export interface SuggestedSpeciesOptions {
  /** The filters as they are right now, read from the URL or from the route. */
  value: ProductFilters;
  /**
   * Where the suggested filters go. `replace` is true: the reader did not ask for
   * this, so it belongs in the place of the current history entry, not after it.
   */
  onApply: (next: ProductFilters, replace: boolean) => void;
}

export interface SuggestedSpecies {
  /** The saved animal, once it is known. `undefined` while it is not, or if none. */
  species: Species | undefined;
  /** Whether the filter in force is the suggested one, and should be declared. */
  isApplied: boolean;
  /** Stop declaring it. The screen clears the filters itself, as it always did. */
  dismiss: () => void;
}

export function useSuggestedSpecies(
  options: SuggestedSpeciesOptions,
): SuggestedSpecies {
  const { value, onApply } = options;

  // The question is asked only when it has an answer: see `skip` in
  // `useDietaryPreferences`. Mounting the hook unconditionally and skipping the
  // request is the shape that works on both platforms — on the web the same thing
  // used to need a child component, because hooks cannot be conditional.
  const { isAuthenticated } = useSession();
  const { preferences } = useDietaryPreferences({ skip: !isAuthenticated });
  const species = preferences?.species;

  const [isApplied, setApplied] = useState(false);
  const considered = useRef(false);

  useEffect(() => {
    if (considered.current || species === undefined) {
      return;
    }
    considered.current = true;
    if (!isEmptyProductFilters(value)) {
      return;
    }
    onApply({ ...value, species }, true);
    setApplied(true);
  }, [value, species, onApply]);

  const dismiss = useCallback(() => {
    setApplied(false);
  }, []);

  return {
    species,
    // The reader choosing another animal takes the line away by itself: the
    // sentence names a species, and naming the wrong one is worse than silence.
    isApplied: isApplied && species !== undefined && value.species === species,
    dismiss,
  };
}
