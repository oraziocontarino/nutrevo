/**
 * Passwords: `crypto.scrypt` of the standard library, a salt per user, and a constant
 * time comparison.
 *
 * Why not bcrypt or argon2: both are native dependencies, and `scrypt` is in Node
 * already, memory hard, and parameterised here in one place. The stored form carries
 * its own parameters, so raising the cost later does not invalidate the hashes that
 * are already out there — an old hash is verified with the parameters it was written
 * with, and rewritten on the next successful sign in if we ever want to.
 */
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { ScryptOptions } from "node:crypto";

/** `scrypt` as a promise, keeping the options argument the callback form accepts. */
function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, derived) => {
      if (error !== null) {
        reject(error);
        return;
      }
      resolve(derived);
    });
  });
}

/** The cost parameters a new hash is written with. */
export const SCRYPT_PARAMETERS = {
  /** CPU and memory cost. */
  N: 16_384,
  /** Block size. */
  r: 8,
  /** Parallelisation. */
  p: 1,
  /** Length of the derived key, in bytes. */
  keyLength: 64,
  /** Length of the salt, in bytes. */
  saltLength: 16,
} as const;

/** How a stored password is written: the algorithm, its parameters, the salt, the key. */
const FORMAT = "scrypt";

/** The derived key of a password, with the parameters it was derived with. */
async function derive(
  password: string,
  salt: Buffer,
  parameters: { N: number; r: number; p: number; keyLength: number },
): Promise<Buffer> {
  return scryptAsync(password, salt, parameters.keyLength, {
    N: parameters.N,
    r: parameters.r,
    p: parameters.p,
    // scrypt needs about `128 * N * r` bytes; the default limit is below that at
    // N = 16384, so it is raised here on purpose rather than lowering the cost.
    maxmem: 256 * parameters.N * parameters.r,
  });
}

/**
 * The string stored in `nv_users.passwordHash`.
 *
 * `scrypt$N$r$p$<salt base64>$<key base64>`. The plain password is never stored,
 * never logged and never part of an answer.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SCRYPT_PARAMETERS.saltLength);
  const key = await derive(password, salt, SCRYPT_PARAMETERS);

  return [
    FORMAT,
    String(SCRYPT_PARAMETERS.N),
    String(SCRYPT_PARAMETERS.r),
    String(SCRYPT_PARAMETERS.p),
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

/**
 * A hash of a password nobody has, computed once.
 *
 * It is what an unknown address is checked against, so «no such user» and «wrong
 * password» cost the same and cannot be told apart by timing the answer.
 */
let decoyHash: Promise<string> | undefined;

/** That decoy, built on first use. */
export function decoyPasswordHash(): Promise<string> {
  decoyHash ??= hashPassword(randomBytes(32).toString("base64url"));
  return decoyHash;
}

/** The parts of a stored hash, or `null` when the string is not one of ours. */
function parseStoredHash(stored: string): {
  salt: Buffer;
  key: Buffer;
  parameters: { N: number; r: number; p: number; keyLength: number };
} | null {
  const parts = stored.split("$");
  if (parts.length !== 6) {
    return null;
  }

  const [format, rawN, rawR, rawP, rawSalt, rawKey] = parts;
  if (
    format !== FORMAT ||
    rawN === undefined ||
    rawR === undefined ||
    rawP === undefined ||
    rawSalt === undefined ||
    rawKey === undefined
  ) {
    return null;
  }

  const N = Number.parseInt(rawN, 10);
  const r = Number.parseInt(rawR, 10);
  const p = Number.parseInt(rawP, 10);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return null;
  }

  const salt = Buffer.from(rawSalt, "base64");
  const key = Buffer.from(rawKey, "base64");
  if (salt.length === 0 || key.length === 0) {
    return null;
  }

  return { salt, key, parameters: { N, r, p, keyLength: key.length } };
}

/**
 * Whether a password matches what was stored.
 *
 * Constant time: the comparison is `timingSafeEqual`, and a malformed stored hash
 * answers `false` instead of throwing, so a broken row cannot be told apart from a
 * wrong password by timing it.
 */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parsed = parseStoredHash(stored);
  if (parsed === null) {
    return false;
  }

  const candidate = await derive(password, parsed.salt, parsed.parameters);
  if (candidate.length !== parsed.key.length) {
    return false;
  }

  return timingSafeEqual(candidate, parsed.key);
}
