/**
 * Cronologia — what the reader has looked at, newest first, with the line they
 * can delete. The history is user data, kept in the RTK Query cache and never
 * copied into a slice.
 */
import { Button, EmptyState, Skeleton } from "@nutrevo/design-system/web";
import { useHistory } from "@nutrevo/business-logic";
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

/**
 * Mounted inside the tabs of «I miei prodotti», where the page already has its
 * own `<h1>`: `showHeader` is how the tab asks for the list without a second
 * heading. On its own the screen keeps its header.
 */
export function HistoryScreen({
  showHeader = true,
}: {
  readonly showHeader?: boolean;
}) {
  const { entries, remove, pendingIds, isLoading } = useHistory();

  return (
    <>
      {showHeader ? (
        <ScreenHeader
          title={it.history.title}
          description={it.history.description}
        />
      ) : (
        <p className="nvw-Screen-text">{it.history.description}</p>
      )}

      {isLoading ? (
        <Skeleton shape="block" lines={3} label={it.history.loading} />
      ) : entries.length === 0 ? (
        <EmptyState
          title={it.history.emptyTitle}
          description={it.history.emptyDescription}
        />
      ) : (
        <ProductCardList label={it.history.listLabel}>
          {entries.map((entry) => (
            <ProductCardListItem key={entry.id}>
              <ProductCard
                to={paths.product(entry.product.id)}
                title={productTitle(entry.product.brand, entry.product.name)}
                score={entry.evaluation.overallScore}
                grade={entry.evaluation.grade}
                bandLabel={translate.band(entry.evaluation.band)}
                scoreAccessibleLabel={scoreAccessibleLabel(
                  entry.evaluation.overallScore,
                  entry.evaluation.grade,
                  entry.evaluation.band,
                )}
                tags={[translate.historySource(entry.source)]}
                meta={formatDateTime(entry.viewedAt)}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    isPending={pendingIds.includes(entry.id)}
                    aria-label={`${it.history.remove}: ${productTitle(
                      entry.product.brand,
                      entry.product.name,
                    )}`}
                    onPress={() => {
                      remove(entry.id);
                    }}
                  >
                    {it.history.remove}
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
