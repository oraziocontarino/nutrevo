/**
 * L'amministratore vede una segnalazione in coda e la chiude.
 *
 * Niente chiama `refetch()`: la transizione invalida il tag della coda in
 * `api-client`, la lista si rilegge da sola, e il finto risponde una coda vuota
 * la seconda volta perché la segnalazione è stata chiusa. È la stessa catena
 * del pannello delle proposte, ed è esattamente quello che questo test prova.
 *
 * Prova anche la regola che il contratto difende: `openReportCount` esiste qui
 * e **solo** qui.
 */
import { paths } from "../../src/app/paths";
import { it as words, translate } from "../../src/i18n/it";
import {
  anAdminProductReport,
  anAdminSession,
  aProductReport,
  adminScenario,
  A_REPORT_NOTE,
  productReportQueueMocks,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("chiudere una segnalazione la toglie dalla coda di chi la deve leggere", async ({
  page,
  mock,
}) => {
  const line = anAdminProductReport();
  const queue = productReportQueueMocks(line);

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/status")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, ...queue.mocks]);

  await page.goto(paths.admin);

  await page.getByRole("tab", { name: words.adminReports.tabLabel }).click();

  const pending = page.getByRole("list", {
    name: words.adminReports.queueLabel,
  });
  await expect(pending.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText(line.report.comment)).toBeVisible();

  await page
    .getByRole("button", { name: words.adminReports.confirmClose })
    .first()
    .click();

  const dialog = page.getByRole("dialog", {
    name: words.adminReports.closeDialogTitle,
  });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(words.adminReports.noteLabel).fill(A_REPORT_NOTE);
  await dialog
    .getByRole("button", { name: words.adminReports.confirmClose })
    .click();

  await expect(
    page.getByRole("heading", { name: words.adminReports.emptyTitle }),
  ).toBeVisible();

  // La nota viaggia con la transizione: il contratto la pretende, e una
  // decisione senza motivo non si può rivedere dopo.
  expect(sent).toEqual([{ status: "resolved", note: A_REPORT_NOTE }]);
});

test("prendere in carico una segnalazione non chiede nessuna nota", async ({
  page,
  mock,
}) => {
  // Prendere in carico non chiude niente: la riga resta in coda, `in_review`.
  const queue = productReportQueueMocks(anAdminProductReport(), {
    answersWith: aProductReport({ status: "in_review" }),
    leavesQueue: false,
  });

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/status")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, ...queue.mocks]);

  await page.goto(paths.admin);
  await page.getByRole("tab", { name: words.adminReports.tabLabel }).click();

  await page
    .getByRole("button", {
      name: translate.productReportTransition("in_review"),
    })
    .click();

  // La riga resta, nel suo stato nuovo, e la nota non è stata chiesta.
  // Dentro la coda: il filtro per stato ha una voce con la stessa parola, e senza
  // questo perimetro il test passava o falliva secondo se la coda si era già riletta.
  await expect(
    page
      .getByRole("list", { name: words.adminReports.queueLabel })
      .getByText(translate.productReportStatus("in_review")),
  ).toBeVisible();
  expect(sent).toEqual([{ status: "in_review" }]);
});

test("il conteggio delle segnalazioni si vede nel pannello e non sulla scheda", async ({
  page,
  mock,
}) => {
  const line = anAdminProductReport({ openReportCount: 11 });
  const queue = productReportQueueMocks(line);

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, ...queue.mocks]);

  await page.goto(paths.admin);
  await page.getByRole("tab", { name: words.adminReports.tabLabel }).click();

  // Nel pannello, dove serve a capire che undici persone dicono la stessa cosa.
  await expect(page.getByText(/11/)).toBeVisible();

  // E non sulla scheda pubblica, dove sarebbe una gogna: tre segnalazioni di un
  // concorrente affosserebbero un prodotto onesto.
  await page.goto(paths.product(line.report.productId));
  const main = page.getByRole("main");
  await expect(main.getByText(words.adminReports.openCountLabel)).toHaveCount(
    0,
  );
});
