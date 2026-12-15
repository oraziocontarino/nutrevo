/**
 * Cerca — the catalogue first, the AI second.
 *
 * `useProductSearch` already debounces and skips the empty query: the screen only
 * owns what the reader typed. When the catalogue has nothing, the way out is the AI
 * lookup, which carries the same words over to its own screen.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  EmptyState,
  SearchField,
  Skeleton,
} from "@nutrevo/design-system/web";
import { useProductSearch } from "@nutrevo/business-logic";
import { it, productTitle, translate } from "../i18n/it";
import { paths } from "../app/paths";
import {
  ProductCardList,
  ProductCardListItem,
  ProductLinkRow,
  ScreenHeader,
} from "../components/ProductCard";
import "./screens.css";

export function SearchScreen() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { results, isFetching, isEmpty } = useProductSearch(query);

  const goToLookup = (): void => {
    void navigate(`${paths.lookup}?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <>
      <ScreenHeader title={it.search.title} />

      <SearchField
        label={it.search.fieldLabel}
        placeholder={it.search.placeholder}
        description={it.search.description}
        clearLabel={it.search.clear}
        value={query}
        onChange={setQuery}
        onSubmit={setQuery}
        onClear={() => {
          setQuery("");
        }}
      />

      <div className="nvw-Screen-section">
        {query.trim() === "" ? (
          <EmptyState
            title={it.search.idleTitle}
            description={it.search.idleDescription}
          />
        ) : isFetching && results.length === 0 ? (
          <Skeleton shape="block" lines={3} label={it.search.searching} />
        ) : isEmpty ? (
          <EmptyState
            title={it.search.emptyTitle}
            description={it.search.emptyDescription}
            action={
              <Button variant="primary" onPress={goToLookup}>
                {it.search.startAiLookup}
              </Button>
            }
          />
        ) : (
          <ProductCardList label={it.search.resultsLabel}>
            {results.map((product) => (
              <ProductCardListItem key={product.id}>
                <ProductLinkRow
                  to={paths.product(product.id)}
                  title={productTitle(product.brand, product.name)}
                  tags={[
                    translate.species(product.species),
                    translate.productForm(product.form),
                    translate.category(product.category),
                  ]}
                />
              </ProductCardListItem>
            ))}
          </ProductCardList>
        )}
      </div>
    </>
  );
}
