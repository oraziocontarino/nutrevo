/**
 * Alternative — same category, same animal, a better grade.
 *
 * The list arrives ordered from the server and is not reordered here. Without a
 * product in the path there is nothing to be an alternative *to*, so the screen
 * says so and points at the search instead of showing an empty list.
 */
import { Link, useParams } from "react-router-dom";
import { EmptyState, Skeleton } from "@nutrevo/design-system/web";
import { useProductAlternatives } from "@nutrevo/business-logic";
import { it, productTitle, scoreAccessibleLabel, translate } from "../i18n/it";
import { paths } from "../app/paths";
import {
  ProductCard,
  ProductCardList,
  ProductCardListItem,
  ScreenHeader,
} from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

export function AlternativesScreen() {
  const { productId } = useParams();
  const { alternatives, isLoading } = useProductAlternatives(productId);

  if (productId === undefined) {
    return (
      <>
        <ScreenHeader title={it.alternatives.title} />
        <EmptyState
          title={it.alternatives.pickTitle}
          description={it.alternatives.pickDescription}
          action={
            <Link className="nvw-Product-link" to={paths.search}>
              {it.alternatives.goToSearch}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <ScreenHeader
        title={it.alternatives.title}
        description={it.alternatives.description}
      />

      {isLoading ? (
        <Skeleton shape="block" lines={3} label={it.alternatives.loading} />
      ) : alternatives.length === 0 ? (
        <EmptyState
          title={it.alternatives.emptyTitle}
          description={it.alternatives.emptyDescription}
        />
      ) : (
        <ProductCardList label={it.alternatives.listLabel}>
          {alternatives.map((alternative) => (
            <ProductCardListItem key={alternative.product.id}>
              <ProductCard
                to={paths.product(alternative.product.id)}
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
              />
            </ProductCardListItem>
          ))}
        </ProductCardList>
      )}
    </>
  );
}
