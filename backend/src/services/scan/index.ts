/**
 * What the scanning screen needs from the server: one call, and the limit on it.
 */
export {
  createScanRefiner,
  REFINEMENT_SYSTEM_PROMPT,
  REFINEMENT_TIMEOUT_MS,
  ScanReadingSchema,
  SCAN_READING_JSON_SCHEMA,
  type RefinementCallReport,
  type ScanReading,
  type ScanRefiner,
  type ScanRefinerOptions,
} from "./refineScanText.js";
export { isGroundedIn } from "./grounding.js";

import type { AppConfig } from "../../config.js";
import type { AiCallRepository } from "../../repositories/index.js";
import { createScanRefiner } from "./refineScanText.js";
import type { ScanRefiner } from "./refineScanText.js";

/**
 * The refiner the configuration asks for, or `null` when no model is configured.
 *
 * `null` is not a hole: the project is meant to run without a key, and the route
 * then answers `ai_unavailable` instead of inventing a reading. Built from the same
 * configuration and written to the same ledger as step 5, so a refinement costs
 * what a page extraction costs and shows up on the same panel.
 */
export function createScanRefinerFrom(
  config: AppConfig,
  options: {
    readonly aiCalls: AiCallRepository;
    readonly fetchImpl?: typeof fetch;
    readonly onLedgerError?: (error: unknown) => void;
    readonly log?: (
      message: string,
      detail?: Readonly<Record<string, unknown>>,
    ) => void;
  },
): ScanRefiner | null {
  const { baseUrl, model, apiKey } = config.ai;
  if (
    config.ai.provider !== "http" ||
    baseUrl === undefined ||
    model === undefined ||
    apiKey === undefined
  ) {
    return null;
  }

  return createScanRefiner({
    baseUrl,
    model,
    apiKey,
    onCall: async (report) => {
      try {
        await options.aiCalls.insert({
          provider: "http",
          model,
          operation: "refineScanText",
          durationMs: report.durationMs,
          outcome: report.outcome,
          ...(report.httpStatus === undefined
            ? {}
            : { httpStatus: report.httpStatus }),
          ...(report.rejectedFields === undefined
            ? {}
            : { rejectedFields: report.rejectedFields }),
          ...(report.costUsd === undefined ? {} : { costUsd: report.costUsd }),
        });
      } catch (error) {
        options.onLedgerError?.(error);
      }
    },
    ...(options.fetchImpl === undefined
      ? {}
      : { fetchImpl: options.fetchImpl }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
}
