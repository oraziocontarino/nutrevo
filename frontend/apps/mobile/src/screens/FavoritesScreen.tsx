/**
 * Preferiti — the products set aside, with the way to take one off again.
 *
 * `RequireAuth` wraps the body and does not mount it without a session: see the
 * note in `app/guards.tsx`.
 */
import { StyleSheet, View } from "react-native";
import { Button, EmptyState, Skeleton } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useFavorites } from "@nutrevo/business-logic";
import {
  formatDateTime,
  it,
  productTitle,
  scoreAccessibleLabel,
  translate,
} from "../i18n/it";
import { RequireAuth } from "../shell/guards";
import { useAppNavigation } from "../shell/routes";
import { ProductRow } from "../components/ProductRow";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export function FavoritesScreen() {
  return <RequireAuth>{() => <FavoritesList />}</RequireAuth>;
}

function FavoritesList() {
  const navigation = useAppNavigation();
  const { favorites, remove, pendingIds, isLoading } = useFavorites();

  return (
    <Screen>
      <ScreenHeader
        title={it.favorites.title}
        description={it.favorites.description}
      />

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={3} label={it.favorites.loading} />
        ) : favorites.length === 0 ? (
          <EmptyState
            title={it.favorites.emptyTitle}
            description={it.favorites.emptyDescription}
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.favorites.listLabel}
            style={styles.list}
          >
            {favorites.map((favorite) => {
              const title = productTitle(
                favorite.product.brand,
                favorite.product.name,
              );
              return (
                <ProductRow
                  key={favorite.id}
                  title={title}
                  score={favorite.evaluation.overallScore}
                  grade={favorite.evaluation.grade}
                  bandLabel={translate.band(favorite.evaluation.band)}
                  scoreAccessibleLabel={scoreAccessibleLabel(
                    favorite.evaluation.overallScore,
                    favorite.evaluation.grade,
                    favorite.evaluation.band,
                  )}
                  tags={[
                    translate.species(favorite.product.species),
                    translate.category(favorite.product.category),
                  ]}
                  meta={formatDateTime(favorite.addedAt)}
                  onPress={() => {
                    navigation.navigate("Product", {
                      productId: favorite.product.id,
                    });
                  }}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      isPending={pendingIds.includes(favorite.product.id)}
                      onPress={() => {
                        remove(favorite.product.id);
                      }}
                    >
                      {`${it.product.removeFavorite}: ${title}`}
                    </Button>
                  }
                />
              );
            })}
          </View>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
