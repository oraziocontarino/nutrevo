/**
 * What `createNutrevoStore` hands to every thunk and to the base query as the thunk
 * extra argument.
 *
 * It carries the two things that differ between the web app and the mobile app — where
 * the API answers and where the tokens live — so that neither the api nor a slice has to
 * reach for a module level singleton to find them.
 */
import type { TokenStorage } from "./tokenStorage.js";

export interface NutrevoThunkExtra {
  /** Where the API answers, e.g. `""` behind the reverse proxy, a full origin on mobile. */
  readonly baseUrl: string;
  readonly tokenStorage: TokenStorage;
}

/** The shape of a thunk API that carries our extra argument. */
export interface WithNutrevoExtra {
  extra: NutrevoThunkExtra;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * True when `value` is the extra argument this package installs. The base query receives
 * `extra` as `unknown`, so it is checked rather than asserted.
 */
export function isNutrevoThunkExtra(
  value: unknown,
): value is NutrevoThunkExtra {
  if (!isRecord(value)) {
    return false;
  }
  const { baseUrl, tokenStorage } = value;
  return typeof baseUrl === "string" && isRecord(tokenStorage);
}
