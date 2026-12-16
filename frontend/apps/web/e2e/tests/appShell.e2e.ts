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
 * Il resto del file guarda l'account, che dalla barra è uscito: non è più una
 * destinazione né sul telefono né sul rail, si raggiunge dall'avatar che apre un
 * menù, e sul telefono anche dal Drawer. Le due asserzioni che tengono in piedi la
 * decisione sono speculari — «Profilo» non è un collegamento della navigazione, ed
 * è una voce del menù — perché toglierlo di là senza metterlo di qua lo
 * renderebbe irraggiungibile, e il contrario lo lascerebbe in due posti.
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
 * «Scansiona» sta in mezzo, e ci sta in tutt'e due gli stati della sessione.
 *
 * Il posto centrale non è estetica: quella voce è disegnata più in grande
 * perché il codice a barre è una via d'ingresso di primo livello, e il centro
 * è dove arriva il pollice senza spostare la mano. Le destinazioni sono
 * quattro, quindi la `TabBar` aggiunge in coda uno spazio di riempimento che
 * **non è una voce** — ed è per questo che qui si contano i collegamenti, per
 * ruolo: il riempimento è fuori dall'albero di accessibilità e non deve
 * comparire in questo conto, oggi né mai.
 */
for (const [name, signedIn] of [
  ["da autenticato", true],
  ["da ospite", false],
] as const) {
  test(`sul telefono le destinazioni restano quattro e «Scansiona» è la centrale, ${name}`, async ({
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
    await expect(entries).toHaveCount(4);
    // Terza di quattro: con il riempimento in coda, è lo spazio di mezzo dei
    // cinque che la barra disegna.
    await expect(entries.nth(2)).toHaveAccessibleName(words.nav.scan);
    await expect(entries.nth(3)).toHaveAccessibleName(
      signedIn ? words.nav.mine : words.nav.login,
    );
  });
}

test("sul telefono l'account sta dietro l'avatar, e anche nel Drawer", async ({
  page,
  mock,
}) => {
  await page.setViewportSize(PHONE);
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.search);

  // Fuori dalle destinazioni: nella barra in basso «Profilo» non c'è più.
  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(
    navigation.getByRole("link", { name: words.nav.profile, exact: true }),
  ).toHaveCount(0);

  // L'innesco si chiama come chi legge, non «Account»: è lui a dare il nome al
  // menù, che di suo non ne ha. L'avatar da solo sarebbe muto.
  const trigger = page.getByRole("button", {
    name: aUser().displayName,
    exact: true,
  });
  await expect(trigger).toBeVisible();
  await trigger.click();

  const accountMenu = page.getByRole("menu");
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.profile, exact: true }),
  ).toBeVisible();
  await expect(
    accountMenu.getByRole("menuitem", { name: words.nav.logout, exact: true }),
  ).toBeVisible();

  await accountMenu
    .getByRole("menuitem", { name: words.nav.profile, exact: true })
    .click();
  await expect(page).toHaveURL(paths.profile);

  // L'altra via, quella del pollice sinistro: il Drawer elenca le stesse voci.
  await page.getByRole("button", { name: words.app.openMenu }).click();
  const drawer = page.getByRole("dialog", { name: words.app.menuTitle });
  await expect(
    drawer.getByRole("link", { name: words.nav.profile, exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("link", { name: words.nav.method, exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("button", { name: words.nav.logout, exact: true }),
  ).toBeVisible();
});

test("sul rail l'account è il solo accesso al profilo, e niente si illumina su «Profilo»", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.profile);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  await expect(
    navigation.getByRole("link", { name: words.nav.profile, exact: true }),
  ).toHaveCount(0);
  // «Profilo» non appartiene più a nessuna destinazione: la barra non deve
  // illuminarne una a caso. Zero evidenziate è la risposta giusta.
  await expect(navigation.locator('[aria-current="page"]')).toHaveCount(0);

  await page
    .getByRole("button", { name: aUser().displayName, exact: true })
    .click();
  await expect(
    page
      .getByRole("menu")
      .getByRole("menuitem", { name: words.nav.profile, exact: true }),
  ).toBeVisible();
});

test("«Amministrazione» sta nel menù dell'account, non fra le voci secondarie", async ({
  page,
  mock,
}) => {
  await seedSession(page, anAdminSession());
  await mock(adminScenario);

  await page.goto(paths.search);

  const navigation = page.getByRole("navigation", {
    name: words.app.navigation,
  });
  // Era qui accanto a «Metodo di valutazione»: chi la usa la cerca sotto il
  // proprio nome, non in un elenco di pagine sul prodotto.
  await expect(
    navigation.getByRole("link", { name: words.nav.admin, exact: true }),
  ).toHaveCount(0);

  await page
    .getByRole("button", { name: anAdminSession().user.displayName })
    .click();
  await expect(
    page
      .getByRole("menu")
      .getByRole("menuitem", { name: words.nav.admin, exact: true }),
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
