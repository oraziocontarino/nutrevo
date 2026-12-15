/**
 * Il guscio responsive: la TabBar sotto i 48rem, il rail sopra, e mai tutt'e due.
 *
 * Che una sola navigazione sia raggiungibile per volta non è gusto: due `<nav>`
 * vive insieme raddoppiano l'ordine di tabulazione, e chi naviga da tastiera
 * attraversa due volte le stesse cinque destinazioni. Per questo l'asserzione che
 * conta, su entrambe le larghezze, è `toHaveCount(1)` sulla navigazione principale:
 * quella nascosta esce dall'albero di accessibilità, e se un giorno smettesse di
 * uscirne questo test lo direbbe.
 *
 * Il Drawer esiste solo sul telefono. Si apre dall'`AppBar`, si chiude con `Esc` e
 * **si chiude navigando**: un pannello lasciato aperto sopra la pagina appena aperta
 * è il difetto classico di questo guscio.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import { baseScenario, seedSession } from "../mocks/index";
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
