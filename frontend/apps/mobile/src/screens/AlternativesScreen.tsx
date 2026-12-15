/**
 * Alternative — same category, same animal, a better grade.
 *
 * Two entrances, one screen: the tab, which has no product to be an alternative
 * *to* and says so, and the push from a product sheet, which has one. The list
 * arrives ordered from the server and is not reordered here.
 */
import { StyleSheet, View } from "react-native";
import { Button, EmptyState, Skeleton } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useProductAlternatives } from "@nutrevo/business-logic";
import { it, productTitle, scoreAccessibleLabel, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { ProductRow } from "../components/ProductRow";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export type AlternativesScreenProps = {
  /** Absent on the tab: there is nothing to be an alternative to yet. */
  readonly productId?: string;
};

export function AlternativesScreen({ productId }: AlternativesScreenProps) {
  const navigation = useAppNavigation();
  const { alternatives, isLoading } = useProductAlternatives(productId);

  if (productId === undefined) {
    return (
      <Screen>
        <ScreenHeader title={it.alternatives.title} />
        <EmptyState
          title={it.alternatives.pickTitle}
          description={it.alternatives.pickDescription}
          action={
            <Button
              variant="primary"
              onPress={() => {
                navigation.navigate("Tabs");
              }}
            >
              {it.alternatives.goToSearch}
            </Button>
          }
        />
      </Screen>
    );
  }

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
