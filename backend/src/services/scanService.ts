/**
 * The scanning screen's one call, with the limit that makes it affordable.
 *
 * Thin on purpose: the model call is `scan/refineScanText.ts`, the two guards on
 * what it answers are in there and in `scan/grounding.ts`, and what is left here is
 * the pair of decisions that belong to the service rather than to either —
 * **who may call it** and **how often**.
 *
 * The limit is counted **per person**, in `nv_rate_limits`, with the same limiter
 * the sign in attempts use. It is not a security measure and does not pretend to
 * be one: it is the only thing standing between a phone left face up with the
 * scanning screen open and a bill, because the camera does not get bored.
 */
import type { RefineScanTextRequest, ScanRefinement } from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import {
  createRateLimiter,
  SCAN_REFINE_RATE_LIMIT,
  type RateLimiter,
} from "./rateLimiter.js";
import type { RateLimitRepository } from "../repositories/index.js";
import type { ScanRefiner } from "./scan/index.js";

/** Everything the routes do with a camera reading. */
export interface ScanService {
  refine(
    userId: string,
    request: RefineScanTextRequest,
  ): Promise<ScanRefinement>;
}

export interface ScanServiceOptions {
  /** `null` when no model is configured, which is the default of this project. */
  readonly refiner: ScanRefiner | null;
  readonly rateLimits: RateLimitRepository;
  /** Overridden by the tests that drive the clock. */
  readonly rateLimiter?: RateLimiter;
  readonly now?: () => Date;
}

export function createScanService(options: ScanServiceOptions): ScanService {
  const rateLimiter =
    options.rateLimiter ?? createRateLimiter(options.rateLimits);
  const clock = options.now ?? (() => new Date());

  return {
    async refine(userId, request) {
      // Counted before the model is reached, and never forgotten on success: this
      // limit caps a cost, and a successful call is exactly the one that cost
      // something. That is the opposite of the sign in limit, which forgets its
      // counter the moment somebody gets their password right.
      const verdict = await rateLimiter.hit(
        "scan_refine",
        userId,
        SCAN_REFINE_RATE_LIMIT,
        clock(),
      );

      if (!verdict.allowed) {
        throw new AppError("rate_limited", {
          detail:
            `At most ${String(SCAN_REFINE_RATE_LIMIT.limit)} refinements every ` +
            `${String(SCAN_REFINE_RATE_LIMIT.windowSeconds / 60)} minutes`,
          retryAfterSeconds: verdict.retryAfterSeconds,
        });
      }

      if (options.refiner === null) {
        // No key, no model. Saying so is the honest answer; the screen then keeps
        // the reading it has and the barcode path is unaffected.
        throw new AppError("ai_unavailable");
      }

      const refinement = await options.refiner.refine({
        text: request.text,
        ...(request.species === undefined ? {} : { species: request.species }),
      });

      if (refinement === null) {
        // Refused, timed out, or an answer its schema threw away. All the same to
        // the caller, and all the same to the screen: nothing was refined.
        throw new AppError("ai_unavailable");
      }

      return refinement;
    },
  };
}
