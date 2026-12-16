/**
 * A report on a product, and the line of the administrator's queue around it.
 *
 * Valid by default against `ProductReportSchema` and `AdminProductReportSchema`.
 * The comment and the note both clear `MIN_PRODUCT_REPORT_COMMENT_LENGTH`, which
 * is the contract's floor and the one both forms enforce: a factory that handed
 * back a comment of four characters would make a test fail for a reason that has
 * nothing to do with what it is testing.
 */
import {
  MIN_PRODUCT_REPORT_COMMENT_LENGTH,
  type AdminProductReport,
  type ProductReport,
} from "@nutrevo/contracts";
import { aProduct, A_PRODUCT_ID } from "./product";

export const A_PRODUCT_REPORT_ID = "rep-buona-crocchetta-1";

/** A comment that passes the contract's floor, for a test to type. */
export const A_REPORT_COMMENT =
  "La composizione stampata sul sacco da 12 kg è diversa da questa";

/** A closing note that passes the same floor. */
export const A_REPORT_NOTE =
  "Verificato sulla confezione: composizione corretta e valutazione rifatta";

function assertLongEnough(label: string, value: string): void {
  if (value.length < MIN_PRODUCT_REPORT_COMMENT_LENGTH) {
    throw new Error(
      `${label} is ${String(value.length)} characters: the contract asks for at least ${String(MIN_PRODUCT_REPORT_COMMENT_LENGTH)}.`,
    );
  }
}

export function aProductReport(
  overrides: Partial<ProductReport> = {},
): ProductReport {
  const comment = overrides.comment ?? A_REPORT_COMMENT;
  assertLongEnough("The comment of a report", comment);
  if (overrides.adminNote !== undefined) {
    assertLongEnough("The administrator's note", overrides.adminNote);
  }

  return {
    id: A_PRODUCT_REPORT_ID,
    productId: A_PRODUCT_ID,
    reportedBy: "usr-sara",
    comment,
    status: "open",
    createdAt: "2026-03-15T09:00:00.000Z",
    ...overrides,
  };
}

/**
 * One line of the queue: the report, the product it is about, and the count of
 * open reports — the number that exists **only** in this answer.
 */
export function anAdminProductReport(
  overrides: Partial<AdminProductReport> = {},
): AdminProductReport {
  return {
    report: aProductReport(),
    product: aProduct(),
    openReportCount: 3,
    ...overrides,
  };
}

/** The report as it comes back once an administrator has closed it. */
export function aResolvedProductReport(
  overrides: Partial<ProductReport> = {},
): ProductReport {
  return aProductReport({
    status: "resolved",
    decidedAt: "2026-03-15T11:00:00.000Z",
    decidedBy: "usr-admin",
    adminNote: A_REPORT_NOTE,
    ...overrides,
  });
}
