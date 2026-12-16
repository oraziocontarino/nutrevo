/**
 * «Questo prodotto è sbagliato»: a report on a product, with a comment and nothing
 * else.
 *
 * **A report is not a `ReviewEdit`, and the two are kept apart on purpose.** A
 * `ReviewEdit` proposes a change to an *evaluation* and carries the very fields it
 * would change; a report proposes nothing at all — it says something is wrong and
 * leaves a sentence. Folding them together would mean one entity with half its
 * fields always empty and two different approval flows sharing one `status`.
 *
 * **A report changes nothing about the product.** The catalogue, the search, the
 * sheet and the rankings answer exactly what they answered before it arrived. The
 * count of open reports exists only in the answers of the admin panel: on a public
 * sheet it would be a pillory, and three reports from a competitor would sink an
 * honest product.
 */
import {
  IdSchema,
  IsoDateTimeSchema,
  paginated,
  PaginationQuerySchema,
  z,
} from "./common.js";
import { ProductSchema } from "./product.js";

/** The least a comment must be, so a report says something an administrator can act on. */
export const MIN_PRODUCT_REPORT_COMMENT_LENGTH = 10;

/**
 * The most a comment may be.
 *
 * A limit, not a guess: without one a single person can write a megabyte into the
 * queue, and nobody reads a megabyte. It is generous enough for a label copied out
 * by hand, which is the longest honest report there is.
 */
export const MAX_PRODUCT_REPORT_COMMENT_LENGTH = 1000;

/**
 * How many **open** reports one person may hold on one product.
 *
 * The limit is per target — the (person, product) pair — the way the limits on
 * passwords are per email and per token, and not per caller. Without it one person
 * fills the panel by themselves and the queue stops being readable. One is enough:
 * somebody who has already been heard about a product adds nothing by saying it
 * again, and a second problem with the same product fits in the same sentence.
 */
export const MAX_OPEN_PRODUCT_REPORTS_PER_PRODUCT = 1;

/**
 * Where a report is.
 *
 * Deliberately **not** `pending | approved | rejected`: those are the words of a
 * proposal, and a report proposes nothing, so «approved» would name nothing.
 *
 *  - `open` — nobody has looked at it yet;
 *  - `in_review` — an administrator has taken it on;
 *  - `resolved` — the thing it complained about was dealt with (the product was
 *    corrected, or withdrawn);
 *  - `dismissed` — the report does not hold, and the product stays as it is.
 *
 * The first two are **open**; the last two are **closed**.
 */
export const ProductReportStatusSchema = z
  .enum(["open", "in_review", "resolved", "dismissed"])
  .openapi("ProductReportStatus", {
    description: "Where the report is. It is born `open`.",
    example: "open",
  });

export type ProductReportStatus = z.infer<typeof ProductReportStatusSchema>;

/** The two states that still await an administrator. */
export const OPEN_PRODUCT_REPORT_STATUSES = [
  "open",
  "in_review",
] as const satisfies readonly ProductReportStatus[];

/** The two states an administrator has already decided. */
export const CLOSED_PRODUCT_REPORT_STATUSES = [
  "resolved",
  "dismissed",
] as const satisfies readonly ProductReportStatus[];

/** Whether a report still waits for somebody. */
export function isOpenProductReportStatus(
  status: ProductReportStatus,
): boolean {
  return (
    OPEN_PRODUCT_REPORT_STATUSES as readonly ProductReportStatus[]
  ).includes(status);
}

/**
 * The state an administrator may move a report to.
 *
 * `open` is missing on purpose: it is the state a report is **born** in, and
 * reopening a decided one would erase the trace of the decision that closed it.
 */
export const ProductReportTransitionSchema = z
  .enum(["in_review", "resolved", "dismissed"])
  .openapi("ProductReportTransition", {
    description:
      "Where an administrator moves a report. `open` is not here: it is where a report starts, never where it is put back.",
    example: "resolved",
  });

export type ProductReportTransition = z.infer<
  typeof ProductReportTransitionSchema
>;

/** The comment of a report, with both its limits. */
const CommentSchema = z
  .string()
  .trim()
  .min(
    MIN_PRODUCT_REPORT_COMMENT_LENGTH,
    `Say what is wrong in at least ${String(MIN_PRODUCT_REPORT_COMMENT_LENGTH)} characters`,
  )
  .max(
    MAX_PRODUCT_REPORT_COMMENT_LENGTH,
    `At most ${String(MAX_PRODUCT_REPORT_COMMENT_LENGTH)} characters`,
  )
  .openapi({
    description:
      "What is wrong with this product, in the words of whoever saw it",
    example: "La composizione non è quella stampata sul sacco da 12 kg",
  });

/** A report on a product. */
export const ProductReportSchema = z
  .object({
    id: IdSchema,
    productId: IdSchema.openapi({
      description: "The product the report is about",
    }),
    reportedBy: IdSchema.openapi({ description: "Who reported it" }),
    comment: CommentSchema,
    status: ProductReportStatusSchema,
    createdAt: IsoDateTimeSchema,
    decidedAt: IsoDateTimeSchema.optional().openapi({
      description: "When an administrator last moved it",
    }),
    decidedBy: IdSchema.optional().openapi({
      description: "The administrator who moved it",
    }),
    adminNote: z
      .string()
      .min(MIN_PRODUCT_REPORT_COMMENT_LENGTH)
      .max(MAX_PRODUCT_REPORT_COMMENT_LENGTH)
      .optional()
      .openapi({
        description:
          "What the administrator wrote when they closed it. Required on `resolved` and on `dismissed`: a decision with no reason cannot be reviewed later.",
      }),
  })
  .openapi("ProductReport");

export type ProductReport = z.infer<typeof ProductReportSchema>;

/** What a signed in person sends to report a product. */
export const CreateProductReportRequestSchema = z
  .object({ comment: CommentSchema })
  .openapi("CreateProductReportRequest");

export type CreateProductReportRequest = z.infer<
  typeof CreateProductReportRequestSchema
>;

/**
 * What an administrator sends to move a report.
 *
 * The note is required when the new state **closes** the report, and optional when
 * it only takes it on: closing is the decision somebody may have to answer for.
 */
export const UpdateProductReportStatusRequestSchema = z
  .object({
    status: ProductReportTransitionSchema,
    note: z
      .string()
      .trim()
      .min(
        MIN_PRODUCT_REPORT_COMMENT_LENGTH,
        `Say why in at least ${String(MIN_PRODUCT_REPORT_COMMENT_LENGTH)} characters`,
      )
      .max(MAX_PRODUCT_REPORT_COMMENT_LENGTH)
      .optional()
      .openapi({
        description:
          "Why it is being closed. Required for `resolved` and `dismissed`.",
        example: "Composizione corretta e valutazione rifatta",
      }),
  })
  .refine((body) => body.status === "in_review" || body.note !== undefined, {
    error: "Closing a report needs a note saying why",
    path: ["note"],
  })
  .openapi("UpdateProductReportStatusRequest");

export type UpdateProductReportStatusRequest = z.infer<
  typeof UpdateProductReportStatusRequestSchema
>;

/**
 * One line of the administrator's queue.
 *
 * The product travels with the report, because a queue of identifiers is unreadable,
 * and so does `openReportCount` — **the only place that number exists**. It is how
 * an administrator sees that eleven people complained about the same bag, and it is
 * carefully absent from every public answer.
 */
export const AdminProductReportSchema = z
  .object({
    report: ProductReportSchema,
    product: ProductSchema,
    openReportCount: z.number().int().min(1).openapi({
      description:
        "How many reports of this product are still open, this one included. It exists only here: the public sheet never carries it.",
      example: 3,
    }),
  })
  .openapi("AdminProductReport");

export type AdminProductReport = z.infer<typeof AdminProductReportSchema>;

/** What the administrator's queue of reports accepts. */
export const ListProductReportsQuerySchema = PaginationQuerySchema.extend({
  status: ProductReportStatusSchema.optional().openapi({
    description:
      "Keep only the reports in this state. Missing means all of them.",
  }),
}).openapi("ListProductReportsQuery");

export type ListProductReportsQuery = z.infer<
  typeof ListProductReportsQuerySchema
>;

/** A page of the administrator's queue. */
export const ListProductReportsResponseSchema = paginated(
  AdminProductReportSchema,
).openapi("ListProductReportsResponse");

export type ListProductReportsResponse = z.infer<
  typeof ListProductReportsResponseSchema
>;

/** The report named in the path. */
export const ProductReportPathParamsSchema = z
  .object({ reportId: IdSchema })
  .openapi("ProductReportPathParams");

export type ProductReportPathParams = z.infer<
  typeof ProductReportPathParamsSchema
>;
