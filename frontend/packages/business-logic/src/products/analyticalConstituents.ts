/**
 * The analytical panel, in the order of the label and with the unit of each value.
 *
 * Both apps printed the same seven lines in the same order with the same units, and
 * the order is not a matter of wording: it is the order a European label prints the
 * panel in. So it lives once here, and each app only puts the Italian name next to
 * each key.
 *
 * `basis` is not a line: the contract says every value is read per 100 g as sold, and
 * the sheet says so in its heading.
 */
import type { AnalyticalConstituents, MeasureUnit } from "@nutrevo/contracts";

/** A measured line of the panel: everything of the contract but `basis`. */
export type AnalyticalConstituentKey = Exclude<
  keyof AnalyticalConstituents,
  "basis"
>;

/**
 * The unit each line is read in. A `Record`, not a `switch`: adding a value to
 * `AnalyticalConstituentsSchema` without saying how it is read stops the typecheck.
 */
export const ANALYTICAL_CONSTITUENT_UNITS: Readonly<
  Record<AnalyticalConstituentKey, MeasureUnit>
> = {
  protein: "percent",
  fat: "percent",
  fibre: "percent",
  ash: "percent",
  moisture: "percent",
  carbohydrateEstimate: "percent",
  energyKcalPer100g: "kcal",
};

/** The order of the label: macronutrients, then what is left, then the energy. */
export const ANALYTICAL_CONSTITUENT_ORDER: readonly AnalyticalConstituentKey[] =
  [
    "protein",
    "fat",
    "fibre",
    "ash",
    "moisture",
    "carbohydrateEstimate",
    "energyKcalPer100g",
  ];

/** One line of the panel. `value` is `null` when the label does not declare it. */
export interface AnalyticalConstituentRow {
  readonly key: AnalyticalConstituentKey;
  readonly value: number | null;
  readonly unit: MeasureUnit;
}

export function analyticalConstituentRows(
  constituents: AnalyticalConstituents,
): readonly AnalyticalConstituentRow[] {
  return ANALYTICAL_CONSTITUENT_ORDER.map((key) => ({
    key,
    value: constituents[key] ?? null,
    unit: ANALYTICAL_CONSTITUENT_UNITS[key],
  }));
}
