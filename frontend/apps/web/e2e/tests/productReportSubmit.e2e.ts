/**
 * Il lettore segnala che i dati di un prodotto sono sbagliati.
 *
 * Due cose si provano qui, e la seconda conta quanto la prima.
 *
 * 1. Il corpo parte nella forma che il contratto descrive, perché il modulo
 *    valida con lo schema del contratto.
 * 2. **La conferma non promette un intervento.** Dice che la segnalazione è
 *    arrivata e che qualcuno la leggerà, e si ferma: che il prodotto venga
 *    corretto non è ancora un fatto. La regola si prova guardando che nella
 *    conferma non compaia nessuna promessa, non solo che compaia la frase
 *    giusta — una riscrittura ottimista deve far fallire questo test.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aProduct,
  aProductReport,
  A_REPORT_COMMENT,
  baseScenario,
  loggedOutScenario,
  reportProductLimitReachedMock,
  reportProductMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("una segnalazione sul prodotto parte e viene presa in carico", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/reports")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    reportProductMock(aProductReport({ productId: product.id })),
  ]);

  await page.goto(paths.product(product.id));

  await page.getByRole("button", { name: words.productReport.trigger }).click();

  const dialog = page.getByRole("dialog", {
    name: words.productReport.dialogTitle,
  });
  await expect(dialog).toBeVisible();

  await dialog
    .getByLabel(words.productReport.commentLabel)
    .fill(A_REPORT_COMMENT);
  await dialog
    .getByRole("button", { name: words.productReport.submit })
    .click();

  await expect(page.getByText(words.productReport.sentTitle)).toBeVisible();
  await expect(
    page.getByText(words.productReport.sentDescription),
  ).toBeVisible();

  expect(sent).toEqual([{ comment: A_REPORT_COMMENT }]);
});

test("la conferma di una segnalazione non promette che il prodotto sarà corretto", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  await seedSession(page);
  await mock([
    ...baseScenario,
    reportProductMock(aProductReport({ productId: product.id })),
  ]);

  await page.goto(paths.product(product.id));
  await page.getByRole("button", { name: words.productReport.trigger }).click();

  const dialog = page.getByRole("dialog", {
    name: words.productReport.dialogTitle,
  });
  await dialog
    .getByLabel(words.productReport.commentLabel)
    .fill(A_REPORT_COMMENT);
  await dialog
    .getByRole("button", { name: words.productReport.submit })
    .click();

  await expect(page.getByText(words.productReport.sentTitle)).toBeVisible();

  /*
   * Niente futuro promesso. Si guarda la regola e non una frase: se qualcuno
   * riscrive la conferma in «lo correggeremo presto», questo test diventa
   * rosso, che è esattamente quando deve diventarlo.
   */
  await expect(
    dialog.getByText(
      /corregger|sistemer|aggiorner|risolver|provveder|a breve|entro/i,
    ),
  ).toHaveCount(0);
});

test("chi ha già una segnalazione aperta lo scopre, e non è un guasto", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  await seedSession(page);
  await mock([...baseScenario, reportProductLimitReachedMock()]);

  await page.goto(paths.product(product.id));
  await page.getByRole("button", { name: words.productReport.trigger }).click();

  const dialog = page.getByRole("dialog", {
    name: words.productReport.dialogTitle,
  });
  await dialog
    .getByLabel(words.productReport.commentLabel)
    .fill(A_REPORT_COMMENT);
  await dialog
    .getByRole("button", { name: words.productReport.submit })
    .click();

  await expect(page.getByText(words.productReport.alreadyTitle)).toBeVisible();
  // Il `409` è in whitelist: il middleware tace e il riquadro lo dice da sé.
  await expect(
    page.getByText(words.app.genericErrorTitle, { exact: true }),
  ).toHaveCount(0);
});

test("da ospite la scheda prodotto non offre alcun modo di segnalare", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  await mock(loggedOutScenario);
  await page.goto(paths.product(product.id));

  const main = page.getByRole("main");
  await expect(main).toBeVisible();

  /*
   * Non l'assenza di una frase precisa: l'assenza di **qualunque via**. Da
   * ospite una voce privata non si disegna affatto (CLAUDE.md), e segnalare è
   * una voce privata. Si guarda dentro `<main>` come già si prova l'accesso,
   * così un bottone riscritto con altre parole fallisce lo stesso.
   */
  await expect(
    main.getByRole("button", { name: /segnal|problema|errore/i }),
  ).toHaveCount(0);
  await expect(main.getByRole("dialog")).toHaveCount(0);
  // E la riga che serve davvero senza un account è ancora lì.
  await expect(
    page.getByRole("link", { name: words.product.seeAlternatives }),
  ).toBeVisible();
});
