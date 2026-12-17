/**
 * L'amministratore tiene d'occhio quanto spendiamo, e vede subito quando un fornitore
 * smette di rispondere.
 *
 * Due cose si provano, e sono le due che un contatore sbaglia. La prima: la frase che
 * dice che i numeri sono i *nostri* conti e non il saldo del fornitore sta sempre in
 * vista, e il costo dichiarato e quello stimato restano su due righe. La seconda: il
 * rifiuto del fornitore sta **sopra le schede**, quindi si vede anche se
 * l'amministratore non apre quella dei consumi.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  aProviderUsageReport,
  aSearchUsage,
  anAdminSession,
  providerUsageMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("la scheda dei consumi dice che sono i nostri conti e tiene separati dichiarato e stimato", async ({
  page,
  mock,
}) => {
  await seedSession(page, anAdminSession());
  await mock(adminScenario);

  await page.goto(paths.admin);
  await page.getByRole("tab", { name: words.adminUsage.tabLabel }).click();

  await expect(page.getByText(words.adminUsage.disclaimerTitle)).toBeVisible();
  await expect(page.getByText(words.adminUsage.disclaimer)).toBeVisible();

  const search = page.getByRole("region", {
    name: words.adminUsage.serviceName("search"),
  });
  await expect(search.getByText(words.adminUsage.declaredLabel)).toBeVisible();
  await expect(search.getByText(words.adminUsage.estimatedLabel)).toBeVisible();
  await expect(search.getByText(words.adminUsage.money(0.28))).toBeVisible();
  await expect(search.getByText(words.adminUsage.money(9.72))).toBeVisible();

  // Il modello non ha un budget: niente «resta», e la riga che spiega perché.
  const model = page.getByRole("region", {
    name: words.adminUsage.serviceName("ai"),
  });
  await expect(model.getByText(words.adminUsage.noBudget)).toBeVisible();
  await expect(model.getByText(words.adminUsage.remainingLabel)).toHaveCount(0);
});

test("il credito finito di Exa si vede sopra le schede, senza aprire quella dei consumi", async ({
  page,
  mock,
}) => {
  const exhausted = aProviderUsageReport({
    search: aSearchUsage({
      remainingUsd: 2.4,
      exhaustion: {
        kind: "exhausted",
        httpStatus: 402,
        at: "2026-12-16T08:00:00.000Z",
      },
    }),
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, providerUsageMock(exhausted)]);

  await page.goto(paths.admin);

  // Siamo sulla scheda delle proposte: i consumi non sono stati aperti.
  await expect(
    page.getByRole("alert").filter({
      hasText: words.adminUsage.exhaustedTitle("search"),
    }),
  ).toBeVisible();
});

test("un rifiuto di cui non conosciamo la causa non dice che il credito è finito", async ({
  page,
  mock,
}) => {
  const refused = aProviderUsageReport({
    ai: {
      ...aProviderUsageReport().ai,
      exhaustion: {
        kind: "refused",
        httpStatus: 429,
        at: "2026-12-16T08:00:00.000Z",
      },
    },
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, providerUsageMock(refused)]);

  await page.goto(paths.admin);

  const alert = page.getByRole("alert").filter({
    hasText: words.adminUsage.refusedTitle("ai"),
  });
  await expect(alert).toBeVisible();
  // Il titolo non afferma niente che non sappiamo; il testo dice che la causa è ignota.
  await expect(
    alert.getByText(words.adminUsage.refusedTitle("ai")),
  ).not.toContainText(/finito|esaurit/i);
  await expect(alert).toContainText("non lo sappiamo");
});

test("senza rifiuti non compare nessun avviso", async ({ page, mock }) => {
  await seedSession(page, anAdminSession());
  await mock(adminScenario);

  await page.goto(paths.admin);
  await page.getByRole("tab", { name: words.adminUsage.tabLabel }).click();

  await expect(page.getByRole("alert")).toHaveCount(0);
});
