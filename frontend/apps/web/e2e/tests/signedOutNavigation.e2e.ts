/**
 * Da ospite le voci private non esistono: al loro posto c'è la via d'ingresso.
 *
 * La regola di prima era l'opposto — la schermata privata conteneva l'invito ad
 * accedere — e nasceva da un difetto vero: «I miei prodotti» era visibile a
 * tutti, e premerlo sbatteva il lettore su un form senza spiegazioni. Tolta la
 * voce, il difetto non ha più dove accadere, e l'unico modo di chiedere un
 * indirizzo privato da ospite è un segnalibro o un indirizzo scritto a mano.
 * Lì il modulo di accesso **è** la risposta alla domanda, purché riporti
 * esattamente dove si voleva andare: è il terzo test.
 *
 * Il quarto guarda l'altra metà della stessa decisione: niente inviti ad
 * accedere sparsi per le schermate pubbliche.
 */
import type { Page } from "@playwright/test";
import { paths } from "../../src/app/paths";
import { it as words, productTitle } from "../../src/i18n/it";
import {
  A_PASSWORD,
  A_USER_EMAIL,
  aHistoryEntry,
  aProduct,
  baseScenario,
  currentUserMock,
  listHistoryMock,
  loggedOutScenario,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** Gli indirizzi che portano a una schermata privata: da ospite nessun collegamento li nomina. */
const PRIVATE_PREFIXES = [
  paths.mine,
  paths.pets,
  paths.preferences,
  paths.changePassword,
  paths.admin,
];

/** Tutti i `href` della pagina intera, Drawer compreso se è aperto. */
async function allHrefs(page: Page): Promise<readonly string[]> {
  return page.locator("a[href]").evaluateAll((links) =>
    links.flatMap((link) => {
      const href = link.getAttribute("href");
      return href === null ? [] : [href];
    }),
  );
}

test("da ospite la navigazione ha cinque voci: l'accesso al posto di «I miei prodotti», poi «Profilo»", async ({
  page,
  mock,
}) => {
  // The bar of a phone: the rail has «Metodo di valutazione» under its own divider.
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(loggedOutScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  const entries = navigation.getByRole("link");
  await expect(entries).toHaveCount(5);
  await expect(entries.nth(2)).toHaveAccessibleName(words.nav.scan);
  await expect(entries.nth(3)).toHaveAccessibleName(words.nav.login);
  await expect(entries.nth(4)).toHaveAccessibleName(words.nav.profile);
  await expect(
    navigation.getByRole("link", { name: words.nav.mine, exact: true }),
  ).toHaveCount(0);
});

/**
 * Da ospite non esiste **nessuna via** verso le schermate private.
 *
 * Non si cerca una frase («accedi per vedere…») ma l'assenza di vie: nessun `href`
 * che cominci per un indirizzo privato, in nessun punto della pagina, e nessun menù
 * dell'account. Una frase si riscrive e il test passa lo stesso; un collegamento
 * aggiunto altrove no. Si guardano le tre pagine dove un ospite passa davvero — la
 * ricerca, il Profilo e il Drawer — su entrambe le larghezze.
 */
for (const [name, viewport] of [
  ["sul telefono", { width: 390, height: 844 }],
  ["sul desktop", { width: 1280, height: 900 }],
] as const) {
  test(`da ospite ${name} nessun collegamento porta a una schermata privata`, async ({
    page,
    mock,
  }) => {
    await page.setViewportSize(viewport);
    await mock(loggedOutScenario);

    for (const path of [paths.search, paths.profile]) {
      await page.goto(path);
      await expect(
        page.getByRole("navigation", { name: words.app.navigation }),
      ).toBeVisible();

      const hrefs = await allHrefs(page);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        for (const prefix of PRIVATE_PREFIXES) {
          expect(href.startsWith(prefix), `${path}: ${href}`).toBe(false);
        }
      }
      // E non c'è più un menù dell'account da cui entrare.
      await expect(page.locator('[aria-haspopup="menu"]')).toHaveCount(0);
      await expect(page.getByRole("menu")).toHaveCount(0);
    }
  });
}

test("sul telefono il Drawer di un ospite offre Accedi e Registrati, e nessuna voce privata", async ({
  page,
  mock,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(loggedOutScenario);

  await page.goto(paths.search);
  await page.getByRole("button", { name: words.app.openMenu }).click();
  const drawer = page.getByRole("dialog", { name: words.app.menuTitle });

  await expect(
    drawer.getByRole("link", { name: words.nav.login, exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("link", { name: words.nav.register, exact: true }),
  ).toBeVisible();

  const hrefs = await allHrefs(page);
  for (const href of hrefs) {
    for (const prefix of PRIVATE_PREFIXES) {
      expect(href.startsWith(prefix), href).toBe(false);
    }
  }
  await expect(
    drawer.getByRole("button", { name: words.nav.logout, exact: true }),
  ).toHaveCount(0);
});

test("da autenticato la navigazione offre «I miei prodotti» e non l'accesso", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(
    navigation.getByRole("link", { name: words.nav.mine, exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: words.nav.login, exact: true }),
  ).toHaveCount(0);
});

test("un indirizzo privato chiesto da ospite porta all'accesso e poi torna indietro", async ({
  page,
  mock,
}) => {
  const entry = aHistoryEntry({ product: aProduct() });
  await mock([
    ...loggedOutScenario,
    // Dopo l'accesso la cronologia risponde davvero, invece del 401 di prima.
    currentUserMock(),
    listHistoryMock([entry]),
  ]);

  await page.goto(paths.mineHistory);

  await expect(page).toHaveURL(paths.login);
  await expect(
    page.getByRole("heading", { level: 1, name: words.login.title }),
  ).toBeVisible();

  const main = page.getByRole("main");
  await page.getByLabel(words.login.emailLabel).fill(A_USER_EMAIL);
  await page.getByLabel(words.login.passwordLabel).fill(A_PASSWORD);
  await main
    .getByRole("button", { name: words.login.submit, exact: true })
    .click();

  // Esattamente dove si voleva andare, con la cronologia che risponde.
  await expect(page).toHaveURL(paths.mineHistory);
  await expect(
    page.getByRole("link", {
      name: productTitle(entry.product.brand, entry.product.name),
    }),
  ).toBeVisible();
});

test("da ospite la scheda prodotto non invita ad accedere", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  await mock(loggedOutScenario);

  await page.goto(paths.product(product.id));

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: productTitle(product.brand, product.name),
    }),
  ).toBeVisible();
  // As a guest the product sheet offers no way in to the sign in page: signing in
  // is a destination of the navigation (outside `main`), not a part of the sheet.
  // Checked as a rule, not as one sentence, so a reworded invitation fails too.
  const main = page.getByRole("main");
  await expect(main.locator(`a[href$="${paths.login}"]`)).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: /accedi|login|registr/i }),
  ).toHaveCount(0);
  // Resta la riga che serve davvero senza un account.
  await expect(
    page.getByRole("link", { name: words.product.seeAlternatives }),
  ).toBeVisible();
});
