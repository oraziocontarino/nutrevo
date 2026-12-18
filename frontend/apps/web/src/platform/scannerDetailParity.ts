/**
 * The one number the camera component writes and the shared logic reads, held to
 * one value by the compiler.
 *
 * ## Why it cannot simply be imported from one place
 *
 * `BarcodeScanner` draws a grey grid of the crop; `sharpness.ts` scores it. They
 * live in `@nutrevo/design-system` and `@nutrevo/business-logic`, and the arrows
 * of this project forbid either from importing the other — a design system that
 * knew about application logic is the first thing `npm run lint` refuses. So the
 * side is declared twice, by necessity.
 *
 * Twice is tolerable only if something notices when they disagree, and the
 * failure if nothing did would be the worst kind: `sharpnessOf` would read a grid
 * of the wrong shape, answer `0` for every frame, and the burst would pick its
 * two frames in arrival order — which is the behaviour this whole change exists
 * to end, restored silently and with the tests still green.
 *
 * **The app is where the two packages meet**, exactly as `CapturedFrame`'s own
 * comment says of the frame shape, so the check belongs here. It is a type
 * assignment and not a test: `DETAIL_SIDE` and `CAPTURE_DETAIL_SIDE` are literal
 * types, so `nutrevo-tsc` refuses the line the moment the two numbers differ, in
 * every build, without anybody having to run a suite.
 *
 * Nothing imports this module and nothing should. It is checked because
 * `tsconfig.json` includes `src`, which is the whole mechanism.
 */
import type { DETAIL_SIDE } from "@nutrevo/business-logic";
import { CAPTURE_DETAIL_SIDE } from "@nutrevo/design-system/web";

/** Red at compile time if the grid is ever drawn at one size and read at another. */
export const CAPTURE_DETAIL_SIDE_AGREES: typeof DETAIL_SIDE =
  CAPTURE_DETAIL_SIDE;
