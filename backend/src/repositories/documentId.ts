/**
 * The border between Mongo's `_id` and the contract's `id`.
 *
 * This is the **only** module of the backend that is allowed to know `ObjectId`
 * exists. A repository converts here, on the way in and on the way out, so a document
 * as Mongo stores it never reaches a route and `_id` never reaches a client.
 */
import { ObjectId } from "mongodb";
import type { z } from "zod";
import { AppError } from "../plugins/errorHandler.js";

/** Whether a string can be read as an `ObjectId`. */
export function isObjectIdLike(value: string): boolean {
  return ObjectId.isValid(value) && new ObjectId(value).toHexString() === value;
}

/**
 * The `ObjectId` of a public identifier, or `null` when the string is not one.
 *
 * `null` rather than a throw: an identifier out of a URL is user input, and the
 * caller answers `product_not_found`, which is what «no such product» means here.
 */
export function toObjectId(id: string): ObjectId | null {
  return isObjectIdLike(id) ? new ObjectId(id) : null;
}

/** A fresh identifier, for a document this service is about to write. */
export function newObjectId(): ObjectId {
  return new ObjectId();
}

/** The public identifier of a stored document. */
export function idOf(document: { _id: ObjectId }): string {
  return document._id.toHexString();
}

/** An instant as the contracts carry it. */
export function toIsoDateTime(value: Date): string {
  return value.toISOString();
}

/** An instant as Mongo stores it, so a TTL index can read it. */
export function toDate(value: string): Date {
  return new Date(value);
}

/**
 * The last step of every read: the candidate, already shaped by the repository, is
 * checked against the schema of the contract before it leaves.
 *
 * The parse **is** the type guard — that is why no `as` is needed here and why none
 * is needed in the repositories either. A stored document that does not match the
 * contract is a bug of ours, so it becomes an `internal_error` and a line in the log,
 * never a half valid body on the wire.
 */
export function parseStored<Schema extends z.ZodType>(
  schema: Schema,
  candidate: unknown,
): z.output<Schema> {
  const result = schema.safeParse(candidate);
  if (!result.success) {
    // No detail: the client is never told what a stored document looks like.
    throw new AppError("internal_error", { cause: result.error });
  }

  return result.data;
}
