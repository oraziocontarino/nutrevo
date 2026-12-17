/**
 * Il guscio responsive: la TabBar sotto i 48rem, il rail sopra, e mai tutt'e due.
 *
 * Che una sola navigazione sia raggiungibile per volta non è gusto: due `<nav>`
 * vive insieme raddoppiano l'ordine di tabulazione, e chi naviga da tastiera
 * attraversa due volte le stesse quattro destinazioni. Per questo l'asserzione che
 * conta, su entrambe le larghezze, è `toHaveCount(1)` sulla navigazione principale:
 * quella nascosta esce dall'albero di accessibilità, e se un giorno smettesse di
 * uscirne questo test lo direbbe.
 *
 * Il Drawer esiste solo sul telefono. Si apre dall'`AppBar`, si chiude con `Esc` e
 * **si chiude navigando**: un pannello lasciato aperto sopra la pagina appena aperta
 * è il difetto classico di questo guscio.
 *
 * Il resto del file guarda l'account, che nella barra è **tornato**: «Profilo» è la
 * quinta destinazione, sul telefono e sul rail, e l'avatar in alto a destra non c'è
 * più. Le voci che l'avatar conteneva — Profilo, I miei animali, Amministrazione, Esci,
 * oppure Accedi e Registrati — stanno nella destinazione, nella schermata Profilo e nel
 * Drawer: ogni voce ha il suo test, perché toglierne una in silenzio è il modo in cui
 * una funzione sparisce senza che nessuno se ne accorga.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aUser,
  baseScenario,
  loggedOutScenario,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** Un telefono: sotto `breakpoints.md`, cioè sotto 768px. */
const PHONE = { width: 390, height: 844 };

/** La riga della build: `v0.1.0 · a1b2c3d`. La versione non si scrive qui. */
const BUILD_LINE = /^v\d+\.\d+\.\d+ · /;

test("sul telefono c'è la TabBar, il rail no, e il menù si chiude da solo", async ({
  page,
  mock,
}) => {
  await page.setViewportSize(PHONE);
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(navigation).toHaveCount(1);
  await expect(navigation).toBeVisible();

  // L'`AppBar` è solo del telefono; le voci secondarie del rail non si raggiungono.
  const openMenu = page.getByRole("button", { name: words.app.openMenu });
  await expect(openMenu).toBeVisible();
  await expect(page.getByRole("link", { name: words.nav.method })).toHaveCount(
    0,
  );

  await openMenu.click();
  const drawer = page.getByRole("dialog", { name: words.app.menuTitle });
  await expect(drawer).toBeVisible();

  // La versione è leggibile da dentro il menù: «sto guardando quello nuovo?» è una
  // domanda che si legge, non si indovina.
  await expect(drawer.getByText(BUILD_LINE)).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);

  // Riaperto, e chiuso dalla navigazione stessa.
  await openMenu.click();
  await expect(drawer).toBeVisible();
  await drawer.getByRole("link", { name: words.nav.method }).click();

  await expect(page).toHaveURL(paths.method);
  await expect(drawer).toHaveCount(0);
});

/**
 * Le destinazioni sono cinque e «Scansiona» è la terza, cioè quella di mezzo da sé.
 *
 * Con quattro, la `TabBar` aggiungeva in coda uno spazio di riempimento. Con cinque la
 * regola che lo crea (`slotsFor`: spazi sempre dispari) non ne ha più bisogno, e qui si
 * prova che **non c'è**: né come voce, né come spazio muto. Si contano i figli della
 * lista, non solo i collegamenti, perché un riempimento è fuori dall'albero di
 * accessibilità e un conteggio per ruolo non lo vedrebbe mai.
 */
for (const [name, signedIn] of [
  ["da autenticato", true],
  ["da ospite", false],
] as const) {
  test(`sul telefono le destinazioni sono cinque, «Scansiona» è la terza e non c'è riempimento, ${name}`, async ({
    page,
    mock,
  }) => {
    await page.setViewportSize(PHONE);
    if (signedIn) {
      await seedSession(page);
      await mock(baseScenario);
    } else {
      await mock(loggedOutScenario);
    }

    await page.goto(paths.search);

    const navigation = page.getByRole("navigation", {
      name: words.app.navigation,
    });
    const entries = navigation.getByRole("link");
    await expect(entries).toHaveCount(5);
    await expect(entries.nth(2)).toHaveAccessibleName(words.nav.scan);
    await expect(entries.nth(3)).toHaveAccessibleName(
      signedIn ? words.nav.mine : words.nav.login,
    );
    await expect(entries.nth(4)).toHaveAccessibleName(words.nav.profile);

    // Cinque spazi, tutti voci: nessuno nascosto, nessuno senza nome.
    await expect(navigation.locator("ul > li")).toHaveCount(5);
    await expect(navigation.locator('ul > li[aria-hidden="true"]')).toHaveCount(
      0,
    );
  });
}

test("l'avatar non c'è più: nessun menù dell'account, né sul telefono né sul rail", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock(baseScenario);

  for (const viewport of [PHONE, { width: 1280, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto(paths.search);
    await expect(
      page.getByRole("navigation", { name: words.app.navigation }),
    ).toBeVisible();
    // Il bottone che si chiamava come chi legge, e che apriva il menù.
    await expect(
      page.getByRole("button", { name: aUser().displayName, exact: true }),
    ).toHaveCount(0);
    await expect(page.locator('[aria-haspopup="menu"]')).toHaveCount(0);
  }
});

test("«Profilo» è una destinazione e si illumina, sul telefono e sul rail", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock(baseScenario);

  for (const viewport of [PHONE, { width: 1280, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto(paths.search);

    const navigation = page.getByRole("navigation", {
      name: words.app.navigation,
    });
    await navigation
      .getByRole("link", { name: words.nav.profile, exact: true })
      .click();
    await expect(page).toHaveURL(paths.profile);
    await expect(
      navigation.getByRole("link", { name: words.nav.profile, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
  }
});

/**
 * Le voci che stavano dietro l'avatar, una per una, e dove sono andate.
 *
 *   Profilo           → la quinta destinazione (e una voce del Drawer)
 *   I miei animali    → la schermata Profilo (e il Drawer)
 *   Amministrazione   → la schermata Profilo, solo admin (e il Drawer)
 *   Esci              → la schermata Profilo (e il Drawer)
 *   Accedi            → la quarta destinazione da ospite (e il Drawer)
 *   Registrati        → il Drawer, e il modulo di accesso lo offre già
 */
test("ogni voce dell'avatar ha ancora una casa: Profilo, animali, Esci, nel Profilo e nel Drawer", async ({
  page,
  mock,
}) => {
  await page.setViewportSize(PHONE);
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.profile);
  const main = page.getByRole("main");
  await expect(
    main.getByRole("link", { name: words.nav.pets, exact: true }),
  ).toBeVisible();
  await expect(
    main.getByRole("button", { name: words.nav.logout, exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: words.app.openMenu }).click();
  const drawer = page.getByRole("dialog", { name: words.app.menuTitle });
  for (const name of [words.nav.profile, words.nav.pets, words.nav.method]) {
    await expect(drawer.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(
    drawer.getByRole("button", { name: words.nav.logout, exact: true }),
  ).toBeVisible();
});

test("«Amministrazione» sta nel Profilo e nel Drawer di un admin, e non nella navigazione", async ({
  page,
  mock,
}) => {
  await page.setViewportSize(PHONE);
  await seedSession(page, anAdminSession());
  await mock(adminScenario);

  await page.goto(paths.profile);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(
    navigation.getByRole("link", { name: words.nav.admin, exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: words.nav.admin, exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: words.app.openMenu }).click();
  await expect(
    page
      .getByRole("dialog", { name: words.app.menuTitle })
      .getByRole("link", { name: words.nav.admin, exact: true }),
  ).toBeVisible();
});

test("«Esci» dal Profilo chiude la sessione", async ({ page, mock }) => {
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.profile);
  await page
    .getByRole("main")
    .getByRole("button", { name: words.nav.logout, exact: true })
    .click();

  // Chiusa la sessione, la quarta destinazione torna a essere l'accesso.
  await expect(
    page
      .getByRole("navigation", { name: words.app.navigation })
      .getByRole("link", { name: words.nav.login, exact: true }),
  ).toBeVisible();
});

test("sul desktop c'è il rail, la TabBar no, e la navigazione resta una sola", async ({
  page,
  mock,
}) => {
  // Il viewport predefinito di `Desktop Chrome` è ben oltre 64rem.
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(navigation).toHaveCount(1);
  await expect(navigation).toBeVisible();

  // Le voci secondarie stanno nel rail e in nessun altro posto raggiungibile: è il
  // segno che la navigazione visibile è quella e non la barra in basso.
  await expect(
    navigation.getByRole("link", { name: words.nav.method }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: words.app.openMenu }),
  ).toHaveCount(0);
  await expect(page.getByText(BUILD_LINE)).toBeVisible();
});
