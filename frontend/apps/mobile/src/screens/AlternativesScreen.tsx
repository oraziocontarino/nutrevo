/**
 * Alternative — same category, same animal, a better grade.
 *
 * **One entrance, and that is the change.** «Alternative» used to be one of the
 * five destinations, where it could only say «scegli prima un prodotto»: without
 * a product that screen is empty by definition. It is now reached from a product
 * sheet and nowhere else, so `productId` is required rather than optional, and
 * the empty state it used to need no longer exists. The web made the same move,
 * and says so in `apps/web/src/app/paths.ts`.
 *
 * The list arrives ordered from the server and is not reordered here.
 */
import { StyleSheet, View } from "react-native";
import { EmptyState, Skeleton } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useProductAlternatives } from "@nutrevo/business-logic";
import { it, productTitle, scoreAccessibleLabel, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { ProductRow } from "../components/ProductRow";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export type AlternativesScreenProps = {
  /** Always known: there is no way in without a product. */
  readonly productId: string;
};

export function AlternativesScreen({ productId }: AlternativesScreenProps) {
  const navigation = useAppNavigation();
  const { alternatives, isLoading } = useProductAlternatives(productId);

  return (
    <Screen>
      <ScreenHeader
        title={it.alternatives.title}
        description={it.alternatives.description}
      />

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={3} label={it.alternatives.loading} />
        ) : alternatives.length === 0 ? (
          <EmptyState
            title={it.alternatives.emptyTitle}
            description={it.alternatives.emptyDescription}
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.alternatives.listLabel}
            style={styles.list}
          >
            {alternatives.map((alternative) => (
              <ProductRow
                key={alternative.product.id}
                title={productTitle(
                  alternative.product.brand,
                  alternative.product.name,
                )}
                score={alternative.evaluation.overallScore}
                grade={alternative.evaluation.grade}
                bandLabel={translate.band(alternative.evaluation.band)}
                scoreAccessibleLabel={scoreAccessibleLabel(
                  alternative.evaluation.overallScore,
                  alternative.evaluation.grade,
                  alternative.evaluation.band,
                )}
                tags={[
                  translate.species(alternative.product.species),
                  translate.category(alternative.product.category),
                ]}
                noteLabel={translate.alternativeReason(alternative.reasonKey)}
                onPress={() => {
                  navigation.push("Product", {
                    productId: alternative.product.id,
                  });
                }}
              />
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
