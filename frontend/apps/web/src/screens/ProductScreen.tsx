/**
 * Scheda prodotto — the drawing the contracts were shaped to serve.
 *
 * `useProductEvaluation` gives both the evaluation and its explanation; the
 * explanation already carries `direction`, `level`, `measured` and `scale` read
 * off the `CriterionScore`. Nothing is recomputed here and no threshold is
 * written: the sheet shows what the engine decided, and «Metodo di valutazione»
 * explains the rules it decided by.
 *
 * **The sheet is public.** A reader who is not signed in must be able to open it,
 * read it and share its link — that is why `API.md` keeps the catalogue outside
 * the token. So nothing that belongs to a *person* is asked for from here unless
 * there is a session: the favourites and the line of history are mounted in two
 * small components of their own, and those components are only rendered when
 * `useSession()` says somebody is signed in. The guard is the mounting, not an
 * `if` inside the call: `useFavorites` queries on mount, and a hook that has been
 * mounted has already asked.
 */
import { useState } from "react";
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
import {
  analyticalConstituentRows,
  ingredientRows,
  useFavorites,
  useProduct,
  useProductEvaluation,
  useRecordProductView,
  useSession,
} from "@nutrevo/business-logic";
import type {
  AnalyticalConstituents,
  Evaluation,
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
import { ProductReportDialog } from "../components/ProductReportDialog";
import { ReviewEditDialog } from "../components/ReviewEditDialog";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

/**
 * The recipe as `IngredientList` takes it: primitives, flags already worded.
 *
 * **La giunzione fra ricetta e segnalazioni** la fa `ingredientRows` di
 * business-logic, condivisa con l'app gemella: qui resta solo la traduzione
 * delle chiavi della segnalazione.
 */
function ingredientItems(
  ingredients: readonly Ingredient[],
  flags: readonly IngredientFlag[],
): readonly IngredientListItem[] {
  return ingredientRows(ingredients, flags).map((row) => ({
    id: row.id,
    name: row.name,
    percentage: row.percentage,
    ...(row.flag === undefined
      ? {}
      : {
          flag: translate.flagMark(row.flag.severity),
          flagLabel: translate.ingredientFlag(row.flag.code),
        }),
  }));
}

/**
 * The analytical panel, in the order of the label.
 *
 * **L'ordine e l'unità di ogni riga** li dà `analyticalConstituentRows` di
 * business-logic, condivisa con l'app gemella: qui restano il nome italiano di
 * ogni voce e la parola per quello che l'etichetta non dichiara.
 */
function constituentRows(
  constituents: AnalyticalConstituents,
): readonly { readonly label: string; readonly value: string }[] {
  return analyticalConstituentRows(constituents).map((row) => ({
    label: it.product.constituents[row.key],
    value:
      row.value === null
        ? it.product.constituents.undeclared
        : formatMeasurement(row.value, row.unit),
  }));
}

/**
 * Chi ha scritto la motivazione, in parole.
 *
 * `engine` non è un ripiego grafico di `ai`: dice che il voto è calcolato e che
 * nessuno ha scritto un commento, che è quello che succede quando il fornitore AI
 * non c'è. Le tre fonti hanno tre frasi, e il compilatore chiede tutte e tre.
 */
function rationaleSourceLabel(source: Evaluation["rationaleSource"]): string {
  switch (source) {
    case "ai":
      return it.product.rationaleByAi;
    case "human":
      return it.product.rationaleByHuman;
    case "engine":
      return it.product.rationaleByEngine;
  }
}

/**
 * Il bottone dei preferiti, che esiste solo con una sessione.
 *
 * Sta in un componente suo perché `useFavorites` chiede l'elenco appena è
 * montato: è il montaggio a decidere se la chiamata parte, e da sloggati non
 * parte affatto.
 */
function FavoriteAction({ productId }: { readonly productId: string }) {
  const { isFavorite, add, remove, pendingIds } = useFavorites();
  const isSaved = isFavorite(productId);

  return (
    <Button
      variant={isSaved ? "secondary" : "primary"}
      isPending={pendingIds.includes(productId)}
      onPress={() => {
        if (isSaved) {
          remove(productId);
        } else {
          add(productId);
        }
      }}
    >
      {isSaved ? it.product.removeFavorite : it.product.addFavorite}
    </Button>
  );
}

/**
 * La riga di cronologia, scritta solo con una sessione. Non disegna nulla: è il
 * montaggio stesso a essere la visita.
 */
function RecordVisit({ productId }: { readonly productId: string }) {
  useRecordProductView(productId, "search");
  return null;
}

export function ProductScreen() {
  const { productId } = useParams();
  const { isAuthenticated } = useSession();
  const { data: product, isLoading: isLoadingProduct } = useProduct(productId);
  const { evaluation, explanation, isLoading } =
    useProductEvaluation(productId);
  const [isReporting, setIsReporting] = useState(false);
  const [isReportingProduct, setIsReportingProduct] = useState(false);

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

  return (
    <>
      {isAuthenticated ? <RecordVisit productId={productId} /> : null}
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
                  {/*
                   * Niente stella che non fa nulla, e nemmeno l'invito ad
                   * accedere che stava al suo posto: da ospite la riga resta
                   * quella che è utile senza un account, le alternative. Chi
                   * vuole un account lo trova nella navigazione, dove la voce
                   * «Accedi» è una destinazione intera.
                   */}
                  {isAuthenticated ? (
                    <FavoriteAction productId={productId} />
                  ) : null}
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
              {rationaleSourceLabel(evaluation.rationaleSource)}
              {" · "}
              {it.product.scoringVersion} {evaluation.scoringVersion}
            </p>
          </section>

          <section className="nvw-Screen-section nvw-Screen-actions">
            <Link className="nvw-Product-link" to={paths.method}>
              {it.product.seeMethod}
            </Link>
            {/*
             * Niente via per segnalare da ospite, e non perché la chiamata
             * fallirebbe: è la regola delle voci private di CLAUDE.md. Una
             * porta che si vede e si apre su un modulo di accesso è un
             * dispetto; la via d'ingresso sta nella navigazione. Il guardiano
             * è il montaggio, non un `if` dentro l'invio.
             *
             * Le due segnalazioni restano due, come nei contratti: una
             * discute il **voto** (proposta di modifica), l'altra dice che i
             * **dati** del prodotto sono sbagliati. Fonderle in un bottone
             * solo vorrebbe dire chiedere a chi legge di indovinare quale
             * delle due sta mandando.
             */}
            {isAuthenticated ? (
              <>
                <Button
                  variant="secondary"
                  onPress={() => {
                    setIsReporting(true);
                  }}
                >
                  {it.product.reportProblem}
                </Button>
                <Button
                  variant="secondary"
                  onPress={() => {
                    setIsReportingProduct(true);
                  }}
                >
                  {it.productReport.trigger}
                </Button>
              </>
            ) : null}
          </section>

          {isAuthenticated ? (
            <>
              <ReviewEditDialog
                evaluationId={evaluation.id}
                isOpen={isReporting}
                onOpenChange={setIsReporting}
              />
              <ProductReportDialog
                productId={productId}
                isOpen={isReportingProduct}
                onOpenChange={setIsReportingProduct}
              />
            </>
          ) : null}
        </>
      )}
    </>
  );
}
