/**
 * The bridge has to let go. A listener that survives its component turns every later
 * error into a call on a screen that is no longer there.
 */
import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearApiErrorListeners,
  emitApiError,
  type ApiErrorEvent,
} from "@nutrevo/api-client";
import { useApiErrorListener } from "./useApiErrorListener.js";

const event: ApiErrorEvent = {
  error: {
    endpoint: "getProduct",
    kind: "http",
    status: 500,
    code: "internal_error",
  },
  outcome: "service-failure",
  messageKey: "apiError.generic",
};

afterEach(() => {
  clearApiErrorListeners();
});

describe("useApiErrorListener", () => {
  it("hands the event to the handler", () => {
    const handler = vi.fn();
    renderHook(() => {
      useApiErrorListener(handler);
    });

    emitApiError(event);

    expect(handler).toHaveBeenCalledWith(event);
  });

  it("unsubscribes on unmount", () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => {
      useApiErrorListener(handler);
    });

    unmount();
    emitApiError(event);

    expect(handler).not.toHaveBeenCalled();
  });

  it("does not resubscribe when the handler is rebuilt on every render", () => {
    const calls: string[] = [];
    const { rerender } = renderHook(
      ({ label }: { label: string }) => {
        useApiErrorListener(() => {
          calls.push(label);
        });
      },
      { initialProps: { label: "first" } },
    );

    rerender({ label: "second" });
    emitApiError(event);

    // One call, and with the latest handler: the ref was updated, not the subscription.
    expect(calls).toEqual(["second"]);
  });
});
