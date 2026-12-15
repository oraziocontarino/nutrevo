/**
 * Scheda prodotto — the drawing the contracts were shaped to serve.
 *
 * `useProductEvaluation` gives both the evaluation and its explanation; the
 * explanation already carries `direction`, `level`, `measured` and `scale` read
 * off the `CriterionScore`. Nothing is recomputed here and no threshold is
 * written: the sheet shows what the engine decided, and «Metodo di valutazione»
 * explains the rules it decided by.
 *
 * The product itself still comes from `useGetProductQuery` of api-client: there is
 * no `useProduct` in business-logic yet, and a mobile sheet would need the very
 * same call. It is flagged for the orchestrator, not worked around.
 */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IngredientList,
  ScoreGauge,
  Skeleton,
} from "@nutrevo/design-system/web";
import type { IngredientListItem } from "@nutrevo/design-system/web";
import { useGetProductQuery } from "@nutrevo/api-client";
import {
  useFavorites,
  useHistory,
  useProductEvaluation,
} from "@nutrevo/business-logic";
import type {
  AnalyticalConstituents,
  Ingredient,
  IngredientFlag,
} from "@nutrevo/contracts";
import {
  formatMeasurement,
  it,
  productTitle,
  scoreAccessibleLabel,
  translate,
} from "../i18n/it";
import { paths } from "../app/paths";
import { AdditivesSection } from "../components/AdditivesSection";
import { CriteriaSection } from "../components/CriteriaSection";
import { ReviewEditDialog } from "../components/ReviewEditDialog";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

/** The recipe as `IngredientList` takes it: primitives, flags already worded. */
function ingredientItems(
  ingredients: readonly Ingredient[],
  flags: readonly IngredientFlag[],
): readonly IngredientListItem[] {
  return ingredients.map((ingredient) => {
    const flag = flags.find(
      (candidate) => candidate.ingredientName === ingredient.name,
    );
    return {
      id: `${String(ingredient.position)}-${ingredient.name}`,
      name: ingredient.name,
      percentage: ingredient.percentage ?? null,
      ...(flag === undefined
        ? {}
        : {
            flag: translate.flagMark(flag.severity),
            flagLabel: translate.ingredientFlag(flag.code),
          }),
    };
  });
}

/** The analytical panel, in the order of the label. */
function constituentRows(
  constituents: AnalyticalConstituents,
): readonly { readonly label: string; readonly value: string }[] {
  const undeclared = it.product.constituents.undeclared;
  const percent = (value: number | undefined): string =>
    value === undefined ? undeclared : formatMeasurement(value, "percent");
  return [
    {
      label: it.product.constituents.protein,
      value: percent(constituents.protein),
    },
    { label: it.product.constituents.fat, value: percent(constituents.fat) },
    {
      label: it.product.constituents.fibre,
      value: percent(constituents.fibre),
    },
    { label: it.product.constituents.ash, value: percent(constituents.ash) },
    {
      label: it.product.constituents.moisture,
      value: percent(constituents.moisture),
    },
    {
      label: it.product.constituents.carbohydrateEstimate,
      value: percent(constituents.carbohydrateEstimate),
    },
    {
      label: it.product.constituents.energyKcalPer100g,
      value:
        constituents.energyKcalPer100g === undefined
          ? undeclared
          : formatMeasurement(constituents.energyKcalPer100g, "kcal"),
    },
  ];
}

export function ProductScreen() {
  const { productId } = useParams();
  const { data: product, isLoading: isLoadingProduct } = useGetProductQuery(
    { productId: productId ?? "" },
    { skip: productId === undefined },
  );
  const { evaluation, explanation, isLoading } =
    useProductEvaluation(productId);
  const { isFavorite, add, remove, pendingIds } = useFavorites();
  const { record } = useHistory();
  const [isReporting, setIsReporting] = useState(false);

  // Opening a sheet is what writes a line of history. A mobile sheet would do
  // exactly this, so it belongs in a hook of business-logic: flagged, not moved.
  useEffect(() => {
    if (productId !== undefined) {
      record(productId, "search");
    }
  }, [productId, record]);

  if (productId === undefined) {
    return (
      <EmptyState
        title={it.product.notFoundTitle}
        description={it.product.notFoundDescription}
      />
    );
  }

  if (isLoadingProduct || isLoading) {
    return <Skeleton shape="block" lines={6} label={it.product.loading} />;
  }

  if (product === undefined) {
    return (
      <EmptyState
        title={it.product.notFoundTitle}
        description={it.product.notFoundDescription}
      />
    );
  }

  const isSaved = isFavorite(productId);
  const isBusy = pendingIds.includes(productId);

  return (
    <>
      <BackLink to={paths.search} label={it.product.backToSearch} />
      <ScreenHeader title={productTitle(product.brand, product.name)} />

      <div className="nvw-Product-tags">
        <Badge label={translate.species(product.species)} />
        <Badge label={translate.productForm(product.form)} />
        <Badge label={translate.lifeStage(product.lifeStage)} />
        <Badge label={translate.category(product.category)} />
      </div>

      {evaluation === undefined || explanation === undefined ? (
        <EmptyState
          title={it.product.noEvaluationTitle}
          description={it.product.noEvaluationDescription}
        />
      ) : (
        <>
          <section
            className="nvw-Screen-section"
            aria-label={it.product.scoreSectionLabel}
          >
            <Card padding="lg">
              <div className="nvw-Product-score">
                <ScoreGauge
                  score={evaluation.overallScore}
                  grade={evaluation.grade}
                  bandLabel={translate.band(evaluation.band)}
                  accessibleLabel={scoreAccessibleLabel(
                    evaluation.overallScore,
                    evaluation.grade,
                    evaluation.band,
                  )}
                  size="lg"
                />
                <div className="nvw-Screen-actions">
                  <Button
                    variant={isSaved ? "secondary" : "primary"}
                    isPending={isBusy}
                    onPress={() => {
                      if (isSaved) {
                        remove(productId);
                      } else {
                        add(productId);
                      }
                    }}
                  >
                    {isSaved
                      ? it.product.removeFavorite
                      : it.product.addFavorite}
                  </Button>
                  <Link
                    className="nvw-Product-link"
                    to={paths.productAlternatives(productId)}
                  >
                    {it.product.seeAlternatives}
                  </Link>
                </div>
              </div>
            </Card>
          </section>

          <CriteriaSection
            title={it.product.positiveTitle}
            rows={explanation.positive}
          />
          <CriteriaSection
            title={it.product.negativeTitle}
            rows={explanation.negative}
          />

          <AdditivesSection additives={evaluation.additives} />

          <section className="nvw-Screen-section">
            <h2 className="nvw-Screen-sectionTitle">
              {it.product.ingredientsTitle}
            </h2>
            <IngredientList
              items={ingredientItems(
                product.recipe.ingredients,
                evaluation.flags,
              )}
              emptyLabel={it.product.ingredientsEmpty}
            />
          </section>

          <section className="nvw-Screen-section">
            <h2 className="nvw-Screen-sectionTitle">
              {it.product.constituentsTitle}
            </h2>
            <dl className="nvw-Screen-definitions">
              {constituentRows(product.analyticalConstituents).map((row) => (
                <div key={row.label} className="nvw-Product-definition">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="nvw-Screen-section">
            <h2 className="nvw-Screen-sectionTitle">
              {it.product.rationaleTitle}
            </h2>
            <p className="nvw-Screen-text">{evaluation.rationale}</p>
            <p className="nvw-Screen-text">
              {evaluation.rationaleSource === "ai"
                ? it.product.rationaleByAi
                : it.product.rationaleByHuman}
              {" · "}
              {it.product.scoringVersion} {evaluation.scoringVersion}
            </p>
          </section>

          <section className="nvw-Screen-section nvw-Screen-actions">
            <Link className="nvw-Product-link" to={paths.method}>
              {it.product.seeMethod}
            </Link>
            <Button
              variant="secondary"
              onPress={() => {
                setIsReporting(true);
              }}
            >
              {it.product.reportProblem}
            </Button>
          </section>

          <ReviewEditDialog
            evaluationId={evaluation.id}
            isOpen={isReporting}
            onOpenChange={setIsReporting}
          />
        </>
      )}
    </>
  );
}
