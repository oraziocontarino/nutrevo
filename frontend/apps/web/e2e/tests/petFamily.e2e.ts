/**
 * The family: the first visit invites to add an animal, the animal is added and
 * appears, is changed, and is taken out only after a question that says what happens.
 *
 * The fakes are a little store (`petsMocks`), so the list really does answer
 * differently after each write. What the form **sent** is read off the request: that
 * is the proof that the weight typed with a comma left as a number and that the birth
 * date left as a fact, not as an age.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aPet,
  baseScenario,
  loggedOutScenario,
  petsMocks,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("an animal is added, changed and removed, and removal asks first", async ({
  page,
  mock,
}) => {
  const created = aPet({ name: "Briciola" });
  const updated = aPet({ name: "Briciolina" });

  const sent: { method: string; body: unknown }[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/pets") && request.method() !== "GET") {
      sent.push({ method: request.method(), body: request.postDataJSON() });
    }
  });

  await seedSession(page);
  await mock([...baseScenario, ...petsMocks({ created, updated })]);

  await page.goto(paths.pets);

  // The first time there is nothing to list, and the page says what it is for.
  await expect(
    page.getByRole("heading", { name: words.pets.emptyTitle }),
  ).toBeVisible();
  await expect(page.getByText(words.pets.emptyDescription)).toBeVisible();

  await page.getByRole("button", { name: words.pets.add }).click();
  const form = page.getByRole("dialog", { name: words.pets.addTitle });
  await expect(form).toBeVisible();

  await form.getByLabel(words.pets.nameLabel).fill("Briciola");
  await form
    .getByRole("button", { name: new RegExp(words.pets.speciesLabel) })
    .click();
  await page.getByRole("option", { name: "Gatto" }).click();
  await form.getByLabel(words.pets.weightLabel).fill("4,2");
  await form.getByLabel(words.pets.birth.dayLabel).fill("2019-05-14");
  // The box is a drawing over a hidden input: the label is what a person presses.
  await form.getByText("Sterilizzato", { exact: true }).click();
  await expect(
    form.getByRole("checkbox", { name: "Sterilizzato" }),
  ).toBeChecked();
  await form.getByRole("button", { name: words.pets.save }).click();

  // It is in the list, with the facts that do not depend on today's date.
  const family = page.getByRole("list", { name: words.pets.listLabel });
  await expect(family.getByRole("heading", { name: "Briciola" })).toBeVisible();
  await expect(family.getByText(/Gatto · .* · 4,2 kg/)).toBeVisible();
  await expect(family.getByText("Sterilizzato")).toBeVisible();

  expect(sent).toEqual([
    {
      method: "POST",
      body: {
        name: "Briciola",
        species: "cat",
        birthDate: "2019-05-14",
        weightKg: 4.2,
        targets: ["neutered"],
        // The drawing followed the animal; the coat is the default, not yet chosen.
        icon: { key: "cat_1", color: "brown" },
      },
    },
  ]);

  // Change it: the form starts from the animal.
  await page
    .getByRole("button", { name: words.pets.editAccessibleLabel("Briciola") })
    .click();
  const edit = page.getByRole("dialog", {
    name: words.pets.editTitle("Briciola"),
  });
  await expect(edit.getByLabel(words.pets.nameLabel)).toHaveValue("Briciola");
  await edit.getByLabel(words.pets.nameLabel).fill("Briciolina");
  await edit.getByRole("button", { name: words.pets.save }).click();

  await expect(
    family.getByRole("heading", { name: "Briciolina" }),
  ).toBeVisible();
  expect(sent[1]).toMatchObject({
    method: "PUT",
    body: { name: "Briciolina", birthDate: "2019-05-14", weightKg: 4.2 },
  });

  // Remove it: the question names the animal and says what will happen.
  await page
    .getByRole("button", {
      name: words.pets.removeAccessibleLabel("Briciolina"),
    })
    .click();
  const question = page.getByRole("dialog", {
    name: words.pets.confirmRemove.heading("Briciolina"),
  });
  await expect(
    question.getByText(words.pets.confirmRemove.consequence("Briciolina")),
  ).toBeVisible();

  // Saying no changes nothing, and nothing was sent.
  await question
    .getByRole("button", { name: words.pets.confirmRemove.cancel })
    .click();
  await expect(question).toHaveCount(0);
  await expect(
    family.getByRole("heading", { name: "Briciolina" }),
  ).toBeVisible();
  expect(sent.some((call) => call.method === "DELETE")).toBe(false);

  await page
    .getByRole("button", {
      name: words.pets.removeAccessibleLabel("Briciolina"),
    })
    .click();
  await page
    .getByRole("dialog", {
      name: words.pets.confirmRemove.heading("Briciolina"),
    })
    .getByRole("button", { name: words.pets.confirmRemove.confirm })
    .click();

  await expect(
    page.getByRole("heading", { name: words.pets.emptyTitle }),
  ).toBeVisible();
  expect(sent.at(-1)?.method).toBe("DELETE");
});

test("a birth date in the future is refused at the form, and nothing is sent", async ({
  page,
  mock,
}) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/pets") && request.method() !== "GET") {
      sent.push(request.method());
    }
  });

  await seedSession(page);
  await mock([...baseScenario, ...petsMocks()]);

  await page.goto(paths.pets);
  await page.getByRole("button", { name: words.pets.add }).click();
  const form = page.getByRole("dialog", { name: words.pets.addTitle });

  await form.getByLabel(words.pets.nameLabel).fill("Briciola");
  await form
    .getByRole("button", { name: new RegExp(words.pets.speciesLabel) })
    .click();
  await page.getByRole("option", { name: "Gatto" }).click();
  await form.getByLabel(words.pets.weightLabel).fill("4,2");
  await form.getByLabel(words.pets.birth.dayLabel).fill("2999-01-01");
  await form.getByRole("button", { name: words.pets.save }).click();

  await expect(
    form.getByText("The birth date cannot be in the future"),
  ).toBeVisible();
  expect(sent).toEqual([]);
});

test("a guest is not offered the family, and the address leads to the sign in", async ({
  page,
  mock,
}) => {
  await mock(loggedOutScenario);

  await page.goto(paths.pets);

  await expect(page).toHaveURL(new RegExp(paths.login));
});
