/**
 * Metodo di valutazione — the page that cannot lie.
 *
 * Every number on it is read, at run time, from `contracts/src/domain/scoring.ts`
 * and `grade.ts`: the very modules the backend calls to produce a score. Nothing
 * is typed in by hand, so a threshold that moves moves here too, and a page that
 * disagreed with the engine would be a compile error rather than a wrong sentence
 * nobody noticed.
 *
 * Platform note: the web draws tables. A phone has no room for a four-column
 * table, so the same numbers are label/value rows — the shape changes, the source
 * does not.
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
import {
  DefinitionRow,
  Paragraph,
  Screen,
  ScreenHeader,
  Section,
} from "../components/Screen";

const FORMS = ProductFormSchema.options;
const SPECIES = SpeciesSchema.options;
const LIFE_STAGES = LifeStageSchema.options;

export function MethodScreen() {
  return (
    <Screen>
      <ScreenHeader title={it.method.title} description={it.method.intro} />
      <Paragraph tone="muted">
        {`${it.method.versionLabel}: ${SCORING_VERSION}`}
      </Paragraph>

      <Section title={it.method.weightsTitle}>
        <Paragraph tone="muted">{it.method.weightsDescription}</Paragraph>
        {SCORE_CRITERIA.map((criterion) => (
          <DefinitionRow
            key={criterion}
            label={translate.criterion(criterion)}
            value={`${formatWeight(CRITERION_WEIGHTS[criterion])} · ${
              CRITERION_DIRECTIONS[criterion] === "positive"
                ? it.product.positiveTitle
                : it.product.negativeTitle
            } · ${translate.unit(CRITERION_UNITS[criterion])}`}
          />
        ))}
      </Section>

      <Section title={it.method.gradesTitle}>
        <Paragraph tone="muted">{it.method.gradesDescription}</Paragraph>
        {GRADE_THRESHOLDS.map((threshold) => (
          <DefinitionRow
            key={threshold.grade}
            label={`${threshold.grade} · ${translate.band(threshold.band)}`}
            value={`${formatInteger(threshold.minimumScore)}–${formatInteger(threshold.maximumScore)}`}
          />
        ))}
      </Section>

      <Section title={it.method.carbohydrateTitle}>
        <Paragraph tone="muted">{it.method.carbohydrateDescription}</Paragraph>
        {FORMS.map((form) => (
          <DefinitionRow
            key={form}
            label={translate.productForm(form)}
            value={`${it.method.goodColumn} ${formatMeasurement(CARBOHYDRATE_THRESHOLDS[form].good, "percent")} · ${it.method.poorColumn} ${formatMeasurement(CARBOHYDRATE_THRESHOLDS[form].poor, "percent")} · ${it.method.axisColumn} ${formatMeasurement(CARBOHYDRATE_THRESHOLDS[form].axisMax, "percent")}`}
          />
        ))}
        <Paragraph tone="muted">
          {`${it.method.carnivoreFactor}: ${formatNumber(CARNIVORE_CARBOHYDRATE_FACTOR)}`}
        </Paragraph>
      </Section>

      <Section title={it.method.energyTitle}>
        <Paragraph tone="muted">{it.method.energyDescription}</Paragraph>
        {FORMS.map((form) => (
          <DefinitionRow
            key={form}
            label={translate.productForm(form)}
            value={`${it.method.goodColumn} ${formatMeasurement(ENERGY_THRESHOLDS[form].good, "kcal")} · ${it.method.poorColumn} ${formatMeasurement(ENERGY_THRESHOLDS[form].poor, "kcal")} · ${it.method.axisColumn} ${formatMeasurement(ENERGY_THRESHOLDS[form].axisMax, "kcal")}`}
          />
        ))}
      </Section>

      <Section title={it.method.proteinTitle}>
        <Paragraph tone="muted">{it.method.proteinDescription}</Paragraph>
        {SPECIES.flatMap((species) =>
          FORMS.map((form) => (
            <DefinitionRow
              key={`${species}-${form}`}
              label={`${translate.species(species)} · ${translate.productForm(form)}`}
              value={formatMeasurement(
                PROTEIN_TARGETS[species][form],
                "percent",
              )}
            />
          )),
        )}
      </Section>

      <Section title={it.method.minimumsTitle}>
        <Paragraph tone="muted">{it.method.minimumsDescription}</Paragraph>
        {SPECIES.flatMap((species) =>
          LIFE_STAGES.map((lifeStage) => (
            <DefinitionRow
              key={`${species}-${lifeStage}`}
              label={`${translate.species(species)} · ${translate.lifeStage(lifeStage)}`}
              value={`${it.method.proteinColumn} ${formatMeasurement(NUTRIENT_MINIMUMS[species][lifeStage].protein, "percent")} · ${it.method.fatColumn} ${formatMeasurement(NUTRIENT_MINIMUMS[species][lifeStage].fat, "percent")}`}
            />
          )),
        )}
      </Section>

      <Section title={it.method.ashTitle}>
        <Paragraph tone="muted">
          {`${it.method.ashDescription} ${formatMeasurement(MAX_ASH_DRY_MATTER, "percent")}`}
        </Paragraph>
      </Section>
    </Screen>
  );
}
