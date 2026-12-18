/**
 * Waiting for something that might never answer.
 *
 * ## The defect, exactly
 *
 * `prepareRecognizer` fetches a WebAssembly engine and a dictionary over the
 * network, and `useOcrScan` awaited it with nothing around it. A request that is
 * **refused** rejects, and that path was handled; a request that is **blocked**
 * — a browser's own shields, a captive portal, a shop with one bar of signal —
 * neither resolves nor rejects. The viewfinder then said «sto preparando il
 * lettore…» and went on saying it, the hook stayed `busy`, and every frame after
 * that was dropped on the floor. Nothing failed, so nothing was ever reported.
 *
 * That is the shape of the bug, and it is worth naming because it recurs: **any
 * wait without a deadline is, eventually, an application that has stopped.**
 * This file is the one place in the scanning path where that is prevented, and
 * both the engine's loading and the reading itself go through it.
 *
 * ## Two marks, not one
 *
 * A single deadline can only say «gave up». But a reader staring at a line needs
 * the difference between *slow* and *broken* long before the deadline — a first
 * download of four megabytes on a shop's network is slow and is going to work,
 * and saying nothing about it for half a minute is what makes somebody put the
 * phone down. So `slowAfterMs` fires once, in passing, and the deadline ends it.
 *
 * Pure and platform free: timers and promises, nothing else.
 */

/** What came back, or the fact that nothing did. */
export type Settled<T> =
  { readonly done: true; readonly value: T } | { readonly done: false };

export interface DeadlineOptions {
  /** After this, the answer is «it did not happen». */
  readonly deadlineMs: number;
  /** After this, `onSlow` fires once. Omit for no such mark. */
  readonly slowAfterMs?: number;
  /** Called at most once, and never if the work settled first. */
  readonly onSlow?: () => void;
  /** Gives up at once. The barcode won, and nobody wants this any more. */
  readonly signal?: AbortSignal;
}

/**
 * Awaits `work`, but not for ever.
 *
 * **Never rejects, and never throws.** Its callers are a frame loop and the
 * optical reader's contract, both of which promise the same thing for the same
 * reason: an unreadable frame is the ordinary case, and a helper that threw
 * would force a `try` around every frame that would swallow the real failures
 * along with the ordinary ones. A rejection is therefore reported as `done:
 * false`, exactly like a timeout — from the viewfinder's point of view they are
 * the same event, which is that no answer arrived.
 *
 * Every timer it sets, it clears, on every path. A timer per frame left running
 * under a live camera is how a scanning screen quietly becomes the reason a
 * phone gets warm.
 */
export async function awaitWithin<T>(
  work: Promise<T>,
  options: DeadlineOptions,
): Promise<Settled<T>> {
  const { deadlineMs, slowAfterMs, onSlow, signal } = options;

  let deadline: ReturnType<typeof setTimeout> | undefined;
  let slow: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  const clear = (): void => {
    if (deadline !== undefined) clearTimeout(deadline);
    if (slow !== undefined) clearTimeout(slow);
    if (onAbort !== undefined) signal?.removeEventListener("abort", onAbort);
  };

  if (signal?.aborted ?? false) return { done: false };

  const gaveUp = new Promise<Settled<T>>((resolve) => {
    deadline = setTimeout(() => {
      resolve({ done: false });
    }, deadlineMs);

    if (slowAfterMs !== undefined && onSlow !== undefined) {
      slow = setTimeout(onSlow, slowAfterMs);
    }

    if (signal !== undefined) {
      onAbort = () => {
        resolve({ done: false });
      };
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });

  const finished = work.then(
    (value): Settled<T> => ({ done: true, value }),
    // A rejection is «no answer», not an exception. See above.
    (): Settled<T> => ({ done: false }),
  );

  try {
    return await Promise.race([finished, gaveUp]);
  } finally {
    clear();
  }
}
