import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearApiErrorListeners,
  emitApiError,
  onApiError,
  type ApiErrorEvent,
} from "./bus.js";

const event: ApiErrorEvent = {
  error: {
    endpoint: "listProducts",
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

describe("the api error bus", () => {
  it("hands the event to every subscriber", () => {
    const first = vi.fn();
    const second = vi.fn();
    onApiError(first);
    onApiError(second);

    emitApiError(event);

    expect(first).toHaveBeenCalledExactlyOnceWith(event);
    expect(second).toHaveBeenCalledExactlyOnceWith(event);
  });

  it("really unsubscribes", () => {
    const listener = vi.fn();
    const unsubscribe = onApiError(listener);

    unsubscribe();
    emitApiError(event);

    expect(listener).not.toHaveBeenCalled();
  });

  it("survives being unsubscribed twice", () => {
    const listener = vi.fn();
    const unsubscribe = onApiError(listener);

    unsubscribe();
    unsubscribe();
    emitApiError(event);

    expect(listener).not.toHaveBeenCalled();
  });

  it("does not let one broken listener silence the others", () => {
    const broken = vi.fn(() => {
      throw new Error("the app's own problem");
    });
    const sound = vi.fn();
    onApiError(broken);
    onApiError(sound);

    expect(() => {
      emitApiError(event);
    }).not.toThrow();
    expect(sound).toHaveBeenCalledOnce();
  });

  it("does not replay what a listener was not there for", () => {
    emitApiError(event);
    const late = vi.fn();
    onApiError(late);

    expect(late).not.toHaveBeenCalled();
  });
});
