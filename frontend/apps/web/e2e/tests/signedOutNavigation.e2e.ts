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

test("da ospite la navigazione offre l'accesso al posto di «I miei prodotti»", async ({
  page,
  mock,
}) => {
  await mock(loggedOutScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  // Quattro destinazioni comunque, con «Scansiona» ancora la terza.
  await expect(
    navigation.getByRole("link", { name: words.nav.login, exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: words.nav.mine, exact: true }),
  ).toHaveCount(0);

  // E nel piede del rail le due vie d'ingresso, non una sola.
  await page
    .getByRole("button", { name: words.nav.login, exact: true })
    .click();
  // Il menù si chiama come il controllo che lo apre, qui «Accedi», perché è
  // quello che il lettore ha appena premuto: `Menu.test.tsx` lo fissa. Non lo si
  // cerca per nome: basta che di menù aperto ce ne sia uno solo.
  const accountMenu = page.getByRole("menu");
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.login, exact: true }),
  ).toBeVisible();
  await expect(
    accountMenu.getByRole("menuitem", {
      name: words.nav.register,
      exact: true,
    }),
  ).toBeVisible();

  // E niente altro: «Profilo» e «Amministrazione» non si disegnano affatto da
  // ospite, nemmeno grigie. Una porta che si vede e non si apre è un dispetto, e
  // il menù dell'account è l'ultimo posto dove ne era rimasta una.
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.profile, exact: true }),
  ).toHaveCount(0);
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.admin, exact: true }),
  ).toHaveCount(0);
  await expect(accountMenu.getByRole("menuitem")).toHaveCount(2);
});

test("sul telefono da ospite l'innesco dell'account offre le due vie d'ingresso", async ({
  page,
  mock,
}) => {
  // Sotto `breakpoints.md`: lì l'account è l'icona a destra nell'`AppBar`, al
  // posto dell'avatar che un ospite non ha. Si chiama «Accedi» perché è il nome
  // che passerà al menù.
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(loggedOutScenario);

  await page.goto(paths.search);

  await page
    .getByRole("button", { name: words.nav.login, exact: true })
    .click();
  const accountMenu = page.getByRole("menu");
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.login, exact: true }),
  ).toBeVisible();
  await expect(
    accountMenu.getByRole("menuitem", {
      name: words.nav.register,
      exact: true,
    }),
  ).toBeVisible();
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
