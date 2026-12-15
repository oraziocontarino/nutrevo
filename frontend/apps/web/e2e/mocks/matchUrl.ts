/**
 * Does a `matchUrl` pattern match the URL of a request?
 *
 * The pattern is compared with **path + query**, written from `/api`, the way the
 * real URL reads. Three forms, and nothing else:
 *
 * | Pattern                   | Matches                                      | Does not match             |
 * |---------------------------|----------------------------------------------|----------------------------|
 * | `/api/rankings`           | `/api/rankings`                              | `/api/rankings?page=1`     |
 * | `/api/products/:productId`| `/api/products/42`                           | `/api/products/42/evaluation` |
 * | `/api/lookups*`           | `/api/lookups`, `/api/lookups/7/select`      | `/api/auth/me`             |
 *
 * **A pattern without a trailing `*` never matches a URL that carries a query.** This
 * is the mistake that costs the most time («no mock matched GET
 * /api/products?search=pollo»): a list endpoint is paginated, so its pattern is
 * `/api/products*`. The tail wildcard is greedy — `/api/products*` also answers
 * `/api/products/42` — so a mock for one product declares a higher priority, or comes
 * later in the list.
 *
 * Only a `*` at the very end is a wildcard, and it swallows the rest of path and
 * query, `/` included. A `*` anywhere else is a plain character.
 *
 * Pure: no Playwright, no network. Its own unit test sits next to it.
 */

const TAIL_WILDCARD = "*";
const PARAM_PREFIX = ":";

/** One path segment of a URL: anything but a separator, a query or a fragment. */
const PARAM_SOURCE = "[^/?#]+";

/** Patterns are compiled once: a scenario asks the same question on every request. */
const compiled = new Map<string, RegExp>();

/** Only the parser needs a base: a request URL is absolute, a pattern is not. */
const PARSING_BASE = "http://mocks.invalid";

function escapeLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Path + query of a URL, absolute or relative, without the fragment.
 * `http://localhost:4173/api/products?search=pollo` becomes
 * `/api/products?search=pollo`.
 */
export function toPathAndQuery(url: string): string {
  const parsed = new URL(url, PARSING_BASE);
  return `${parsed.pathname}${parsed.search}`;
}

function toRegExp(pattern: string): RegExp {
  const cached = compiled.get(pattern);
  if (cached !== undefined) {
    return cached;
  }

  const hasTailWildcard = pattern.endsWith(TAIL_WILDCARD);
  const head = hasTailWildcard
    ? pattern.slice(0, -TAIL_WILDCARD.length)
    : pattern;

  const source = head
    .split("/")
    .map((segment) =>
      segment.startsWith(PARAM_PREFIX) && segment.length > 1
        ? PARAM_SOURCE
        : escapeLiteral(segment),
    )
    .join("/");

  const regExp = new RegExp(`^${source}${hasTailWildcard ? ".*" : ""}$`);
  compiled.set(pattern, regExp);
  return regExp;
}

/** True when the pattern matches the path and query of the URL. */
export function matchUrl(pattern: string, url: string): boolean {
  return toRegExp(pattern).test(toPathAndQuery(url));
}
