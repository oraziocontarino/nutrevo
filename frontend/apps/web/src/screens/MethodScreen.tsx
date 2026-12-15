/**
 * Metodo di valutazione — the page that cannot lie.
 *
 * Every number on it is read, at run time, from `contracts/src/domain/scoring.ts`
 * and `grade.ts`: the very modules the backend calls to produce a score. Nothing
 * is typed in by hand, so a threshold that moves moves here too, and a page that
 * disagreed with the engine would be a compile error rather than a wrong sentence
 * nobody noticed.
 *
 * That is the point of the architecture, said out loud: the explanation and the
 * calculation have one source.
 */
import {
  CARBOHYDRATE_THRESHOLDS,
  CARNIVORE_CARBOHYDRATE_FACTOR,
  CRITERION_DIRECTIONS,
  CRITERION_UNITS,
  CRITERION_WEIGHTS,
  ENERGY_THRESHOLDS,
  GRADE_THRESHOLDS,
  LifeStageSchema,
  MAX_ASH_DRY_MATTER,
  NUTRIENT_MINIMUMS,
  PROTEIN_TARGETS,
  ProductFormSchema,
  SCORE_CRITERIA,
  SCORING_VERSION,
  SpeciesSchema,
} from "@nutrevo/contracts";
import {
  formatInteger,
  formatMeasurement,
  formatNumber,
  formatWeight,
  it,
  translate,
} from "../i18n/it";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

const FORMS = ProductFormSchema.options;
const SPECIES = SpeciesSchema.options;
const LIFE_STAGES = LifeStageSchema.options;

export function MethodScreen() {
  return (
    <>
      <ScreenHeader title={it.method.title} description={it.method.intro} />

      <p className="nvw-Screen-text">
        {it.method.versionLabel}: {SCORING_VERSION}
      </p>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.weightsTitle}</h2>
        <p className="nvw-Screen-text">{it.method.weightsDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.criterionColumn}</th>
              <th scope="col">{it.method.weightColumn}</th>
              <th scope="col">{it.method.directionColumn}</th>
              <th scope="col">{it.method.unitColumn}</th>
            </tr>
          </thead>
          <tbody>
            {SCORE_CRITERIA.map((criterion) => (
              <tr key={criterion}>
                <th scope="row">{translate.criterion(criterion)}</th>
                <td>{formatWeight(CRITERION_WEIGHTS[criterion])}</td>
                <td>
                  {CRITERION_DIRECTIONS[criterion] === "positive"
                    ? it.product.positiveTitle
                    : it.product.negativeTitle}
                </td>
                <td>{translate.unit(CRITERION_UNITS[criterion])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.gradesTitle}</h2>
        <p className="nvw-Screen-text">{it.method.gradesDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.gradeColumn}</th>
              <th scope="col">{it.method.bandColumn}</th>
              <th scope="col">{it.method.rangeColumn}</th>
            </tr>
          </thead>
          <tbody>
            {GRADE_THRESHOLDS.map((threshold) => (
              <tr key={threshold.grade}>
                <th scope="row">{threshold.grade}</th>
                <td>{translate.band(threshold.band)}</td>
                <td>
                  {formatInteger(threshold.minimumScore)}–
                  {formatInteger(threshold.maximumScore)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">
          {it.method.carbohydrateTitle}
        </h2>
        <p className="nvw-Screen-text">{it.method.carbohydrateDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.formColumn}</th>
              <th scope="col">{it.method.goodColumn}</th>
              <th scope="col">{it.method.poorColumn}</th>
              <th scope="col">{it.method.axisColumn}</th>
            </tr>
          </thead>
          <tbody>
            {FORMS.map((form) => (
              <tr key={form}>
                <th scope="row">{translate.productForm(form)}</th>
                <td>
                  {formatMeasurement(
                    CARBOHYDRATE_THRESHOLDS[form].good,
                    "percent",
                  )}
                </td>
                <td>
                  {formatMeasurement(
                    CARBOHYDRATE_THRESHOLDS[form].poor,
                    "percent",
                  )}
                </td>
                <td>
                  {formatMeasurement(
                    CARBOHYDRATE_THRESHOLDS[form].axisMax,
                    "percent",
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nvw-Screen-text">
          {it.method.carnivoreFactor}:{" "}
          {formatNumber(CARNIVORE_CARBOHYDRATE_FACTOR)}
        </p>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.energyTitle}</h2>
        <p className="nvw-Screen-text">{it.method.energyDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.formColumn}</th>
              <th scope="col">{it.method.goodColumn}</th>
              <th scope="col">{it.method.poorColumn}</th>
              <th scope="col">{it.method.axisColumn}</th>
            </tr>
          </thead>
          <tbody>
            {FORMS.map((form) => (
              <tr key={form}>
                <th scope="row">{translate.productForm(form)}</th>
                <td>
                  {formatMeasurement(ENERGY_THRESHOLDS[form].good, "kcal")}
                </td>
                <td>
                  {formatMeasurement(ENERGY_THRESHOLDS[form].poor, "kcal")}
                </td>
                <td>
                  {formatMeasurement(ENERGY_THRESHOLDS[form].axisMax, "kcal")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.proteinTitle}</h2>
        <p className="nvw-Screen-text">{it.method.proteinDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.speciesColumn}</th>
              {FORMS.map((form) => (
                <th key={form} scope="col">
                  {translate.productForm(form)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SPECIES.map((species) => (
              <tr key={species}>
                <th scope="row">{translate.species(species)}</th>
                {FORMS.map((form) => (
                  <td key={form}>
                    {formatMeasurement(
                      PROTEIN_TARGETS[species][form],
                      "percent",
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.minimumsTitle}</h2>
        <p className="nvw-Screen-text">{it.method.minimumsDescription}</p>
        <table className="nvw-Screen-table">
          <thead>
            <tr>
              <th scope="col">{it.method.speciesColumn}</th>
              <th scope="col">{it.method.lifeStageColumn}</th>
              <th scope="col">{it.method.proteinColumn}</th>
              <th scope="col">{it.method.fatColumn}</th>
            </tr>
          </thead>
          <tbody>
            {SPECIES.flatMap((species) =>
              LIFE_STAGES.map((lifeStage) => (
                <tr key={`${species}-${lifeStage}`}>
                  <th scope="row">{translate.species(species)}</th>
                  <td>{translate.lifeStage(lifeStage)}</td>
                  <td>
                    {formatMeasurement(
                      NUTRIENT_MINIMUMS[species][lifeStage].protein,
                      "percent",
                    )}
                  </td>
                  <td>
                    {formatMeasurement(
                      NUTRIENT_MINIMUMS[species][lifeStage].fat,
                      "percent",
                    )}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </section>

      <section className="nvw-Screen-section">
        <h2 className="nvw-Screen-sectionTitle">{it.method.ashTitle}</h2>
        <p className="nvw-Screen-text">
          {it.method.ashDescription}{" "}
          {formatMeasurement(MAX_ASH_DRY_MATTER, "percent")}
        </p>
      </section>
    </>
  );
}
