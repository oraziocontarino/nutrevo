/**
 * A criterion is expanded and its banded bar appears: the value, its unit, the word
 * of the level, and the thresholds.
 *
 * Everything drawn there was decided by the engine and travels on the
 * `CriterionScore`: the client recomputes nothing. The bar cannot be read by a
 * screen reader, so it is one `role="img"` whose accessible name is the whole
 * sentence — which is exactly what this test reads.
 */
import { paths } from "../../src/app/paths";
import {
  formatMeasurement,
  scaleAccessibleLabel,
  translate,
} from "../../src/i18n/it";
import {
  anEvaluation,
  aProduct,
  baseScenario,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("expanding a criterion shows its banded bar, with the value and the thresholds", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });
  const energy = evaluation.criteria.find(
    (criterion) => criterion.criterion === "energyDensity",
  );
  if (
    energy === undefined ||
    energy.measured === null ||
    energy.scale === null
  ) {
    throw new Error("The fixture must measure the energy density.");
  }

  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.product(product.id));

  const row = page.getByRole("button", {
    name: new RegExp(translate.criterion("energyDensity")),
  });
  await expect(row).toBeVisible();

  const barLabel = scaleAccessibleLabel(
    "energyDensity",
    formatMeasurement(energy.measured.value, energy.measured.unit),
    energy.level,
  );
  const bar = page.getByRole("img", { name: barLabel });

  // Collapsed: there is no bar to read.
  await expect(bar).toHaveCount(0);

  await row.click();

  await expect(bar).toBeVisible();
  // The end of the axis is open: the last tick reads «800+», which is the engine's
  // own `openEnded`, not a decoration of the client.
  await expect(page.getByText(`${String(energy.scale.max)}+`)).toBeVisible();
});
