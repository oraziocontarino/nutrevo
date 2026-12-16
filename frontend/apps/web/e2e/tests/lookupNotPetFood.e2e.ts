/**
 * La ricerca ha trovato qualcosa che non ci sembra cibo per animali.
 *
 * È il terzo esito di una ricerca senza risultato, e deve dire una frase diversa
 * dagli altri due: «non l'abbiamo trovato» racconta un'altra cosa, e «la ricerca si è
 * rotta» un'altra ancora. La frase che conta è quella che **ammette di potersi
 * sbagliare**: chi legge può avere in mano un sacco di crocchette, e dargli del
 * bugiardo su una scatola che sta guardando è il modo peggiore di avere torto.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aNotFoundLookup,
  createLookupMock,
  loggedOutScenario,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a search that found something that is not pet food says so, without calling anybody a liar", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    createLookupMock([aNotFoundLookup("not_pet_food")]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Lampadina LED E27");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", {
      name: words.lookup.notFound.not_pet_food.title,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.notFound.not_pet_food.description),
  ).toBeVisible();

  // Non la frase dell'altro motivo: i due esiti non dicono la stessa cosa.
  await expect(
    page.getByText(words.lookup.notFound.no_match.description),
  ).toHaveCount(0);

  // Resta la via d'uscita, che è il catalogo.
  await expect(
    page.getByRole("link", { name: words.lookup.goToCatalogue }),
  ).toBeVisible();
});
