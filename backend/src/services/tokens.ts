/**
 * Session tokens: opaque and random, never JWT.
 *
 * The reason, written down because it is a decision and not a habit: **an opaque
 * token is really revoked, a JWT is not**. Deleting the row in `nv_sessions` ends the
 * session at the very next request, while a signed JWT stays valid until it expires
 * no matter what the server thinks of it. The usual argument for JWT — other services
 * verifying a token without asking the database — does not apply here: there is one
 * service, and it holds the database.
 *
 * What is stored is the **fingerprint** (`sha256`) of a token, never the token. A
 * dump of `nv_sessions` therefore grants nobody a session.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** How many random bytes a token is made of. */
export const TOKEN_BYTES = 32;

/** How long an access token is accepted, in seconds. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** How long a refresh token is accepted, in seconds. */
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/** A token nobody can guess: 256 bits of randomness, url safe. */
export function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** The fingerprint of a token, which is the only form that is ever stored. */
export function fingerprintOf(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Whether two fingerprints are the same, without leaking where they differ. */
export function fingerprintsMatch(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** An instant that many seconds from now. */
export function expiryFrom(now: Date, seconds: number): Date {
  return new Date(now.getTime() + seconds * 1000);
}

/** The bearer token of a request, or `null` when there is none. */
export function bearerTokenOf(header: string | undefined): string | null {
  if (header === undefined) {
    return null;
  }

  const match = /^Bearer (.+)$/.exec(header.trim());
  const token = match?.[1]?.trim();
  return token === undefined || token.length === 0 ? null : token;
}
