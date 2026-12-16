/**
 * «Questo prodotto è sbagliato»: reports, and what an administrator does with them.
 *
 * Three promises this file keeps, and they are the reason it exists:
 *
 *  - **reporting changes nothing.** The row is written `open`, and not one field of
 *    the product moves. The catalogue, the search, the sheet and the rankings answer
 *    exactly what they answered a second earlier;
 *  - **the count of open reports lives only in the panel.** It is computed here, for
 *    the queue, and no public read ever asks for it. On a sheet it would be a
 *    pillory, and three reports from a competitor would sink an honest product;
 *  - **a closed report is not reopened.** `resolved` and `dismissed` are the end of
 *    the row, and the note that closed it stays readable next to who wrote it.
 */
import {
  MAX_OPEN_PRODUCT_REPORTS_PER_PRODUCT,
  type AdminProductReport,
  type CreateProductReportRequest,
  type ListProductReportsQuery,
  type ListProductReportsResponse,
  type ProductReport,
  type SessionUser,
  type UpdateProductReportStatusRequest,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import type { Repositories } from "../repositories/index.js";

/** Everything the routes of `productReports` and the report half of `admin` do. */
export interface ProductReportService {
  /** Opens a report. Authenticated, and limited per (person, product). */
  report(
    user: SessionUser,
    productId: string,
    body: CreateProductReportRequest,
    now?: Date,
  ): Promise<ProductReport>;
  /** The administrator's queue, each line with its product and its count. */
  listQueue(
    query: ListProductReportsQuery,
  ): Promise<ListProductReportsResponse>;
  /** Moves a report. Closing it needs the note the contract already demands. */
  setStatus(
    admin: SessionUser,
    reportId: string,
    body: UpdateProductReportStatusRequest,
    now?: Date,
  ): Promise<ProductReport>;
}

/** Builds the service. */
export function createProductReportService(
  repositories: Repositories,
): ProductReportService {
  return {
    async report(user, productId, body, now = new Date()) {
      // Read through the catalogue, so a withdrawn product cannot be reported:
      // there is nothing left to complain about, and `product_not_found` is what
      // every other public read says about it too.
      const product = await repositories.products.byId(productId);
      if (product === null) {
        throw new AppError("product_not_found");
      }

      const open = await repositories.productReports.countOpenByReporter(
        product.id,
        user.id,
      );

      // The limit is per target — this person, this product — the way the limits
      // on passwords are per email and per token. Per caller it would stop
      // nobody: one person with two accounts would fill the queue anyway, and a
      // household behind one address would be punished for nothing.
      if (open >= MAX_OPEN_PRODUCT_REPORTS_PER_PRODUCT) {
        throw new AppError("product_report_limit_reached", {
          detail:
            `At most ${String(MAX_OPEN_PRODUCT_REPORTS_PER_PRODUCT)} open ` +
            "report per person on the same product",
        });
      }

      // The product is read and not written. A report asks; it does not change.
      return repositories.productReports.insert(
        {
          productId: product.id,
          reportedBy: user.id,
          comment: body.comment,
        },
        now,
      );
    },

    async listQueue(query) {
      const page = await repositories.productReports.list(query);

      const products = await repositories.products.byIds(
        page.items.map((report) => report.productId),
      );
      const counts = await repositories.productReports.countOpenByProduct(
        page.items.map((report) => report.productId),
      );

      const items: AdminProductReport[] = [];
      for (const report of page.items) {
        const product = products.get(report.productId);

        // A report whose product has been withdrawn drops out of the queue: the
        // thing it complained about is already gone, and the row stays in the
        // collection for whoever reads the history.
        if (product === undefined) {
          continue;
        }

        items.push({
          report,
          product,
          // At least one, because this very report is open when it is open; a
          // decided report shows the open ones that are left, and 1 when there
          // are none, which is the number the contract allows and the honest
          // floor for a line that exists.
          openReportCount: Math.max(counts.get(report.productId) ?? 0, 1),
        });
      }

      return { items, meta: page.meta };
    },

    async setStatus(admin, reportId, body, now = new Date()) {
      const report = await repositories.productReports.byId(reportId);
      if (report === null) {
        throw new AppError("product_report_not_found");
      }

      const decided = await repositories.productReports.decide(report.id, {
        status: body.status,
        decidedBy: admin.id,
        decidedAt: now,
        ...(body.note === undefined ? {} : { adminNote: body.note }),
      });

      // `null` means it was already closed — either before this call or by
      // somebody else between the read and the write. Both answer the same thing.
      if (decided === null) {
        throw new AppError("product_report_not_open");
      }

      return decided;
    },
  };
}
