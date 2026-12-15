/** Preferiti — the products set aside, with the way to take one off again. */
import { Button, EmptyState, Skeleton } from "@nutrevo/design-system/web";
import { useFavorites } from "@nutrevo/business-logic";
import {
  formatDateTime,
  it,
  productTitle,
  scoreAccessibleLabel,
  translate,
} from "../i18n/it";
import { paths } from "../app/paths";
import {
  ProductCard,
  ProductCardList,
  ProductCardListItem,
  ScreenHeader,
} from "../components/ProductCard";
import "./screens.css";

/** `showHeader`: see `HistoryScreen` — inside the tabs the page owns the `<h1>`. */
export function FavoritesScreen({
  showHeader = true,
}: {
  readonly showHeader?: boolean;
}) {
  const { favorites, remove, pendingIds, isLoading } = useFavorites();

  return (
    <>
      {showHeader ? (
        <ScreenHeader
          title={it.favorites.title}
          description={it.favorites.description}
        />
      ) : (
        <p className="nvw-Screen-text">{it.favorites.description}</p>
      )}

      {isLoading ? (
        <Skeleton shape="block" lines={3} label={it.favorites.loading} />
      ) : favorites.length === 0 ? (
        <EmptyState
          title={it.favorites.emptyTitle}
          description={it.favorites.emptyDescription}
        />
      ) : (
        <ProductCardList label={it.favorites.listLabel}>
          {favorites.map((favorite) => (
            <ProductCardListItem key={favorite.id}>
              <ProductCard
                to={paths.product(favorite.product.id)}
                title={productTitle(
                  favorite.product.brand,
                  favorite.product.name,
                )}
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
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    isPending={pendingIds.includes(favorite.product.id)}
                    aria-label={`${it.product.removeFavorite}: ${productTitle(
                      favorite.product.brand,
                      favorite.product.name,
                    )}`}
                    onPress={() => {
                      remove(favorite.product.id);
                    }}
                  >
                    {it.product.removeFavorite}
                  </Button>
                }
              />
            </ProductCardListItem>
          ))}
        </ProductCardList>
      )}
    </>
  );
}
