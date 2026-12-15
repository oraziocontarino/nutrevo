/**
 * The one bridge between the error middleware and what the user sees.
 *
 * The middleware runs on React Native too: it has no DOM, no toast library and no
 * `Alert`, so it says what happened on a bus and each app registers its own way of
 * showing it. This hook is that registration, and it is the only one: a component
 * that catches a network error itself makes the user read it twice.
 *
 * `handler` is kept in a ref, so a component that rebuilds its callback on every
 * render does not unsubscribe and resubscribe on every render either. The
 * subscription is dropped on unmount.
 */
import { useEffect, useRef } from "react";
import { onApiError, type ApiErrorEvent } from "@nutrevo/api-client";

export function useApiErrorListener(
  handler: (event: ApiErrorEvent) => void,
): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const unsubscribe = onApiError((event) => {
      handlerRef.current(event);
    });
    return unsubscribe;
  }, []);
}
