/**
 * The filters of a list, kept in the route's parameters — the phone's answer to
 * the web's query string.
 *
 * On the web the state of the filters lives in the URL: the back button undoes a
 * filter, a reload loses nothing, and the selection can be sent to somebody else.
 * `useSearchParams` gives all three for free. React Navigation gives only the
 * second: `setParams` survives a remount and a change of tab, but it does not
 * push anything the back button can pop.
 *
 * So the third is built here, and only here — **this is navigation plumbing, not
 * domain logic**. Every selection the reader makes is remembered in a small stack
 * and the hardware back button walks it one step at a time before the system is
 * allowed to handle the press. The result is the behaviour of the web: press
 * back, lose one filter; press it again on a bare list, leave the screen.
 *
 * What the filters *are*, and how they are written down and read back, is not
 * here: it is `productFilters.ts` of business-logic, the same module the web
 * calls. The two platforms cannot drift into two serialisations because neither
 * of them owns one.
 *
 * `useFocusEffect` rather than `useEffect`: two lists both holding filters are
 * mounted at once in a tab navigator, and without it the one in the background
 * would eat the back press of the one on screen.
 */
import { useCallback, useMemo, useRef } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  PRODUCT_FILTER_PARAMS,
  productFiltersFromParams,
  productFiltersToParams,
  type ProductFilters,
} from "@nutrevo/business-logic";
import type { FilterRouteParams } from "./routes";

/**
 * The selection as a **complete** record: every dimension the filters know, set
 * or explicitly `undefined`.
 *
 * `navigation.setParams` merges into what is already there, so writing only the
 * dimensions that are on would leave the ones just cleared standing. Writing
 * them all, every time, makes the merge behave like a replacement — and makes a
 * remembered selection restorable as it was.
 */
function toRouteParams(filters: ProductFilters): FilterRouteParams {
  const written = productFiltersToParams(filters);
  const params: Record<string, string | undefined> = {};
  for (const key of Object.values(PRODUCT_FILTER_PARAMS)) {
    params[key] = written[key];
  }
  return params;
}

export type RouteFilters = {
  readonly filters: ProductFilters;
  /** Writes the selection into the route, and makes it one step of the history. */
  readonly setFilters: (next: ProductFilters) => void;
  /**
   * Writes the selection without making it a step.
   *
   * For what the application decided rather than the reader — the species taken
   * from the dietary preferences. Pushing that onto the stack would make the back
   * button undo something nobody did, which is the mobile twin of the web's
   * `navigate(…, { replace: true })`.
   */
  readonly replaceFilters: (next: ProductFilters) => void;
};

export function useRouteFilters(
  params: FilterRouteParams | undefined,
  setParams: (next: FilterRouteParams) => void,
): RouteFilters {
  const filters = useMemo(
    () => productFiltersFromParams(params ?? {}),
    [params],
  );

  /** Where the back button goes: the selections this screen has been through. */
  const previous = useRef<readonly FilterRouteParams[]>([]);
  // Read inside the back handler, which is registered once per focus and must
  // not see the parameters of the render it was registered on. It is the
  // complete record, not `params`: a half record restores nothing on a merge.
  const current = useRef<FilterRouteParams>(toRouteParams(filters));
  current.current = toRouteParams(filters);

  const setFilters = useCallback(
    (next: ProductFilters) => {
      previous.current = [...previous.current, current.current];
      setParams(toRouteParams(next));
    },
    [setParams],
  );

  const replaceFilters = useCallback(
    (next: ProductFilters) => {
      setParams(toRouteParams(next));
    },
    [setParams],
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          const history = previous.current;
          const last = history[history.length - 1];
          if (last === undefined) {
            // Nothing of ours left to undo: the press belongs to the navigator.
            return false;
          }
          previous.current = history.slice(0, -1);
          setParams(last);
          return true;
        },
      );
      return () => {
        subscription.remove();
      };
    }, [setParams]),
  );

  return { filters, setFilters, replaceFilters };
}
