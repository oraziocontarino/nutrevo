/**
 * Once per search, and once more only when the search is another one.
 *
 * No store and no network here: the hook reads a `LookupState` and calls back. That is
 * exactly what makes it shareable — the jump it triggers is the app's.
 */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LookupState } from "./lookupState.js";
import {
  useOnLookupResolved,
  type OnLookupResolved,
} from "./useOnLookupResolved.js";

/** The state the hook is mounted on, as a union: a literal would narrow it. */
interface Props {
  state: LookupState;
}

function mount(state: LookupState, onResolved: OnLookupResolved) {
  const initialProps: Props = { state };
  return renderHook(
    ({ state: current }: Props) => {
      useOnLookupResolved(current, onResolved);
    },
    { initialProps },
  );
}

const FIRST: LookupState = {
  status: "resolved",
  lookupId: "6710f2b1c8a4e2b9d1f0a3b1",
  productId: "6710f2b1c8a4e2b9d1f0a3c2",
};

const IDLE: LookupState = { status: "idle" };

const SECOND: LookupState = {
  status: "resolved",
  lookupId: "6710f2b1c8a4e2b9d1f0a3b2",
  productId: "6710f2b1c8a4e2b9d1f0a3c3",
};

describe("useOnLookupResolved", () => {
  it("announces the product on the edge into resolved, and only there", () => {
    const onResolved = vi.fn();

    const { rerender } = mount(IDLE, onResolved);

    expect(onResolved).not.toHaveBeenCalled();

    rerender({ state: { status: "submitting" } });
    rerender({
      state: { status: "pending", lookupId: FIRST.lookupId, attempt: 1 },
    });
    expect(onResolved).not.toHaveBeenCalled();

    rerender({ state: FIRST });
    expect(onResolved).toHaveBeenCalledTimes(1);
    expect(onResolved).toHaveBeenCalledWith(
      "6710f2b1c8a4e2b9d1f0a3c2",
      "6710f2b1c8a4e2b9d1f0a3b1",
    );

    // Two renders that find the same state: still one announcement.
    rerender({ state: FIRST });
    rerender({ state: { ...FIRST } });
    expect(onResolved).toHaveBeenCalledTimes(1);
  });

  it("rearms for the next search", () => {
    const onResolved = vi.fn();

    const { rerender } = mount(FIRST, onResolved);

    expect(onResolved).toHaveBeenCalledTimes(1);

    rerender({ state: { status: "idle" } });
    rerender({ state: SECOND });

    expect(onResolved).toHaveBeenCalledTimes(2);
    expect(onResolved).toHaveBeenLastCalledWith(
      "6710f2b1c8a4e2b9d1f0a3c3",
      "6710f2b1c8a4e2b9d1f0a3b2",
    );
  });

  it("does not announce again because the callback is a new function", () => {
    const calls: string[] = [];

    const initialProps: Props = { state: FIRST };
    const { rerender } = renderHook(
      ({ state }: Props) => {
        // A fresh arrow on every render, which is what a screen writes: if the hook
        // watched the callback it would announce again at every one of them.
        useOnLookupResolved(state, (productId) => {
          calls.push(productId);
        });
      },
      { initialProps },
    );

    rerender({ state: FIRST });
    rerender({ state: FIRST });

    expect(calls).toEqual(["6710f2b1c8a4e2b9d1f0a3c2"]);
  });
});
