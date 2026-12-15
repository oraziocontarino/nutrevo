/**
 * The building blocks every contract is made of: identifiers, instants, pagination,
 * health.
 *
 * This is also the one place where the OpenAPI extension is installed on Zod. Every
 * other schema file imports `z` from here, so `.openapi()` is always available and is
 * installed exactly once.
 */
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export { z };

/**
 * The public identifier of a resource. Mongo's `_id` never leaves the backend as it is:
 * the repository maps it onto `id`.
 */
export const IdSchema = z
  .string()
  .min(1, "The identifier is required")
  .openapi("Id", {
    description: "Public identifier of a resource",
    example: "6710f2b1c8a4e2b9d1f0a3c7",
  });

export type Id = z.infer<typeof IdSchema>;

/**
 * An instant, as an ISO 8601 date time string with `Z` or an explicit offset.
 * Dates never travel as `Date`: a `Date` is born later, inside the consumer.
 */
export const IsoDateTimeSchema = z.iso
  .datetime({ offset: true, message: "The date must be an ISO 8601 date time" })
  .openapi("IsoDateTime", {
    description: "Instant as an ISO 8601 date time string",
    example: "2026-03-14T08:00:00.000Z",
  });

export type IsoDateTime = z.infer<typeof IsoDateTimeSchema>;

/** How many items a page holds when the caller does not say. */
export const DEFAULT_PAGE_SIZE = 20;

/** The largest page the API ever answers with. */
export const MAX_PAGE_SIZE = 100;

/**
 * The query every paginated list accepts. Values arrive as strings in the query string,
 * so they are coerced before they are checked.
 */
export const PaginationQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int("The page must be a whole number")
      .min(1, "The page starts from 1")
      .default(1)
      .openapi({ description: "Page to read, starting from 1", example: 1 }),
    pageSize: z.coerce
      .number()
      .int("The page size must be a whole number")
      .min(1, "A page holds at least 1 item")
      .max(MAX_PAGE_SIZE, `A page holds at most ${String(MAX_PAGE_SIZE)} items`)
      .default(DEFAULT_PAGE_SIZE)
      .openapi({
        description: "How many items the page holds",
        example: DEFAULT_PAGE_SIZE,
      }),
  })
  .openapi("PaginationQuery");

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

/** What a paginated answer says about the whole collection. */
export const PaginationMetaSchema = z
  .object({
    page: z
      .number()
      .int()
      .min(1)
      .openapi({ description: "Page this answer holds", example: 1 }),
    pageSize: z.number().int().min(1).openapi({
      description: "How many items the page holds",
      example: DEFAULT_PAGE_SIZE,
    }),
    total: z
      .number()
      .int()
      .min(0)
      .openapi({ description: "Items in the whole collection", example: 42 }),
    totalPages: z.number().int().min(0).openapi({
      description: "How many pages the collection takes",
      example: 3,
    }),
  })
  .openapi("PaginationMeta");

export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

/**
 * A page of anything: the items and what the caller needs to walk the collection.
 *
 * OpenAPI has no generics, so the caller gives the answer its own component name:
 * `paginated(ProductSchema).openapi("ListProductsResponse")`.
 */
export function paginated<ItemSchema extends z.ZodType>(
  itemSchema: ItemSchema,
) {
  return z.object({
    items: z.array(itemSchema),
    meta: PaginationMetaSchema,
  });
}

/** What the service answers when it is asked whether it is alive. */
export const HealthSchema = z
  .object({
    status: z.literal("ok"),
    version: z.string().min(1).openapi({
      description: "Version of the running service",
      example: "1.0.0",
    }),
    uptimeSeconds: z.number().min(0).openapi({
      description: "Seconds since the service started",
      example: 1234.5,
    }),
  })
  .openapi("Health");

export type Health = z.infer<typeof HealthSchema>;
