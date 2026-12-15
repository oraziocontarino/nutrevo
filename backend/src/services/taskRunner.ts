/**
 * Work that happens after the answer has gone out — and, in a test, before it does.
 *
 * `createLookup` answers `pending` at once and lets the AI search run behind it. That
 * is right in production and ruinous in a test: a test that waits for background work
 * waits on a clock, and a test that waits on a clock flakes sooner or later.
 *
 * So the runner is **injected**. Production gets `deferredTaskRunner`, which schedules
 * the task and returns; the tests get `inlineTaskRunner`, which runs it to completion
 * before `run` resolves. The lookup service awaits `run` either way and does not know
 * which one it has — which is exactly why the test and the production path are the
 * same code.
 */

/** How background work is started. */
export interface TaskRunner {
  /**
   * Starts the task. Resolving says the work has been **started**, not finished —
   * except under `inlineTaskRunner`, where the two are the same thing on purpose.
   *
   * The task must never reject: it is the caller's job to catch its own failures and
   * write them down. A runner that is handed a rejecting task reports it and carries
   * on; it never takes the process with it.
   */
  run(task: () => Promise<void>): Promise<void>;
}

/** Where a task that rejected is reported. */
export type TaskFailureReporter = (error: unknown) => void;

/**
 * Production: the task is scheduled and the answer goes out first.
 *
 * `setImmediate` rather than a floating promise, so the work starts after the current
 * turn of the loop — that is, after the reply has been written.
 */
export function deferredTaskRunner(
  onFailure?: TaskFailureReporter,
): TaskRunner {
  return {
    async run(task) {
      setImmediate(() => {
        void task().catch((error: unknown) => {
          onFailure?.(error);
        });
      });
    },
  };
}

/** Tests: the task is finished by the time `run` resolves. No clock, no flake. */
export function inlineTaskRunner(onFailure?: TaskFailureReporter): TaskRunner {
  return {
    async run(task) {
      try {
        await task();
      } catch (error) {
        onFailure?.(error);
      }
    },
  };
}
