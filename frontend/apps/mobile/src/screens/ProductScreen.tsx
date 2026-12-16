/**
 * Scheda prodotto — the drawing the contracts were shaped to serve.
 *
 * `useProductEvaluation` gives both the evaluation and its explanation; the
 * explanation already carries `direction`, `level`, `measured` and `scale` read
 * off the `CriterionScore`. Nothing is recomputed here and no threshold is
 * written: the sheet shows what the engine decided, and «Metodo di valutazione»
 * explains the rules it decided by.
 *
 * **The sheet is public.** A reader who is not signed in must be able to open it
 * and read it. So nothing that belongs to a *person* is asked for from here
 * unless there is a session: the favourites and the line of history are mounted
 * in two small components of their own, and those are only rendered when
 * `useSession()` says somebody is signed in. **The guard is the mounting, not an
 * `if` inside the call**: `useFavorites` queries on mount, and a hook that has
 * been mounted has already asked. This is the web's bug of wave 5, not repeated.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IngredientList,
  ScoreGauge,
  Skeleton,
} from "@nutrevo/design-system/mobile";
import type { IngredientListItem } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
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
import type { RootStackParamList } from "../shell/routes";
import { useAppNavigation } from "../shell/routes";
import { AdditivesSection } from "../components/AdditivesSection";
import { CriteriaSection } from "../components/CriteriaSection";
import { ProductReportSheet } from "../components/ProductReportSheet";
import { ReviewEditSheet } from "../components/ReviewEditSheet";
import {
  DefinitionRow,
  Paragraph,
  Screen,
  ScreenHeader,
  Section,
} from "../components/Screen";

type Props = NativeStackScreenProps<RootStackParamList, "Product">;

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

export function ProductScreen({ route }: Props) {
  const { productId } = route.params;
  const navigation = useAppNavigation();
  const { isAuthenticated } = useSession();
  const { data: product, isLoading: isLoadingProduct } = useProduct(productId);
  const { evaluation, explanation, isLoading } =
    useProductEvaluation(productId);
  const [isReporting, setIsReporting] = useState(false);
  const [isReportingProduct, setIsReportingProduct] = useState(false);

  if (isLoadingProduct || isLoading) {
    return (
      <Screen>
        <Skeleton shape="block" lines={6} label={it.product.loading} />
      </Screen>
    );
  }

  if (product === undefined) {
    return (
      <Screen>
        <EmptyState
          title={it.product.notFoundTitle}
          description={it.product.notFoundDescription}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      {isAuthenticated ? <RecordVisit productId={productId} /> : null}
      <ScreenHeader title={productTitle(product.brand, product.name)} />

      <View style={styles.tags}>
        <Badge label={translate.species(product.species)} />
        <Badge label={translate.productForm(product.form)} />
        <Badge label={translate.lifeStage(product.lifeStage)} />
        <Badge label={translate.category(product.category)} />
      </View>

      {evaluation === undefined || explanation === undefined ? (
        <EmptyState
          title={it.product.noEvaluationTitle}
          description={it.product.noEvaluationDescription}
        />
      ) : (
        <>
          <Card padding="lg">
            <View style={styles.score}>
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
              {/*
               * Signed out there is no star and nothing in its place. The
               * button that used to stand here said «Accedi per salvarlo nei
               * preferiti»: an invitation to sign in, on a sheet somebody
               * opened to read a score. «Accedi» is a destination of the bar
               * now, so a reader who wants an account knows where it is, and
               * this card stays about the product.
               */}
              {isAuthenticated ? (
                <FavoriteAction productId={productId} />
              ) : null}
              <Button
                variant="secondary"
                onPress={() => {
                  navigation.navigate("ProductAlternatives", { productId });
                }}
              >
                {it.product.seeAlternatives}
              </Button>
            </View>
          </Card>

          <CriteriaSection
            title={it.product.positiveTitle}
            rows={explanation.positive}
          />
          <CriteriaSection
            title={it.product.negativeTitle}
            rows={explanation.negative}
          />

          <AdditivesSection additives={evaluation.additives} />

          <Section title={it.product.ingredientsTitle}>
            <IngredientList
              items={ingredientItems(
                product.recipe.ingredients,
                evaluation.flags,
              )}
              emptyLabel={it.product.ingredientsEmpty}
            />
          </Section>

          <Section title={it.product.constituentsTitle}>
            {constituentRows(product.analyticalConstituents).map((row) => (
              <DefinitionRow
                key={row.label}
                label={row.label}
                value={row.value}
              />
            ))}
          </Section>

          <Section title={it.product.rationaleTitle}>
            <Paragraph>{evaluation.rationale}</Paragraph>
            <Paragraph tone="muted">
              {`${rationaleSourceLabel(evaluation.rationaleSource)} · ${
                it.product.scoringVersion
              } ${evaluation.scoringVersion}`}
            </Paragraph>
          </Section>

          <Section>
            <Button
              variant="ghost"
              onPress={() => {
                navigation.navigate("Method");
              }}
            >
              {it.product.seeMethod}
            </Button>
            {/*
             * Two reports, as in the contracts: one argues with the **grade**
             * (a proposed change), the other says the **data** of the product
             * is wrong. A guest sees neither: a door that shows and does not
             * open is a spite.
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
          </Section>

          {isAuthenticated ? (
            <>
              <ReviewEditSheet
                evaluationId={evaluation.id}
                isOpen={isReporting}
                onOpenChange={setIsReporting}
              />
              <ProductReportSheet
                productId={productId}
                isOpen={isReportingProduct}
                onOpenChange={setIsReportingProduct}
              />
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  score: { gap: spacing.md, alignItems: "stretch" },
});
