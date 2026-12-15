/**
 * Cerca — the catalogue first, the AI second.
 *
 * `useProductSearch` already debounces and skips the empty query: the screen only
 * owns what the reader typed. When the catalogue has nothing, the way out is the AI
 * lookup, which carries the same words over to its own screen.
 *
 * **The filters live in the URL, and that is the whole structure of this file.** A
 * filter you cannot send to a friend in a link is not a filter: with the state in
 * the address bar the back button works, a reload loses nothing, and
 * `?species=cat&targets=neutered` can be pasted into a chat. `useSearchParams` is
 * the store, `productFiltersFromParams` / `…ToParams` the two ends of the
 * conversion, and `useProductFilters` holds no state of its own on purpose.
 *
 * The species suggested by the reader's dietary preferences is `useSuggestedSpecies`,
 * in `business-logic`: the phone does the same thing with the same hook, writing the
 * filters back to its route instead of to the address bar.
 */
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  SearchField,
  Skeleton,
} from "@nutrevo/design-system/web";
import {
  PRODUCT_FILTER_PARAMS,
  productFiltersFromParams,
  productFiltersToParams,
  useProductFilters,
  useProductSearch,
  useSuggestedSpecies,
  type ProductFilters,
} from "@nutrevo/business-logic";
import { it, productTitle, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { FilterBar } from "../components/FilterBar";
import { FilterSheet } from "../components/FilterSheet";
import {
  ProductCardList,
  ProductCardListItem,
  ProductLinkRow,
  ScreenHeader,
} from "../components/ProductCard";
import "./screens.css";

/** The page the reader is on, in the link beside the filters. */
const PAGE_PARAM = "page";

export function SearchScreen() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isSheetOpen, setSheetOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(
    () => productFiltersFromParams(Object.fromEntries(searchParams)),
    [searchParams],
  );

  const writeFilters = useCallback(
    (next: ProductFilters, replace = false) => {
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current);
          for (const key of Object.values(PRODUCT_FILTER_PARAMS)) {
            params.delete(key);
          }
          for (const [key, value] of Object.entries(
            productFiltersToParams(next),
          )) {
            params.set(key, value);
          }
          // A changed filter brings the list back to page one. Staying on page 4
          // of a list that now has two is the defect you only meet with real data.
          params.delete(PAGE_PARAM);
          return params;
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  // Every filter the reader touches is a step in the history: that is what makes
  // the back button undo a filter instead of leaving the screen.
  const onFiltersChange = useCallback(
    (next: ProductFilters) => {
      writeFilters(next);
    },
    [writeFilters],
  );

  const control = useProductFilters({
    value: filters,
    onChange: onFiltersChange,
  });

  const page = readPage(searchParams.get(PAGE_PARAM));
  const { results, meta, isFetching, isEmpty } = useProductSearch(query, {
    filters,
    ...(page === undefined ? {} : { page }),
  });

  // ── The species suggested by the reader's own preferences ────────────────────
  // Applied once, out loud, and only when the link carried no filter at all: an
  // explicit intention always beats an inferred one. All of that lives in
  // `useSuggestedSpecies`, which the mobile screen mounts in exactly the same way.
  const suggestion = useSuggestedSpecies({
    value: filters,
    onApply: writeFilters,
  });

  const clearFilters = (): void => {
    suggestion.dismiss();
    control.clear();
  };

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

      <FilterBar
        {...(control.filters.species === undefined
          ? {}
          : { species: control.filters.species })}
        onToggleSpecies={control.toggleSpecies}
        isEmpty={control.isEmpty}
        onClear={clearFilters}
        sheet={{
          activeCount: control.activeCount,
          onOpen: () => {
            setSheetOpen(true);
          },
        }}
      />

      {suggestion.isApplied && suggestion.species !== undefined ? (
        <p className="nvw-FilterHint">
          <span>
            {it.filters.fromPreferences(translate.species(suggestion.species))}
          </span>
          <Button variant="ghost" size="sm" onPress={clearFilters}>
            {it.filters.removeFromPreferences}
          </Button>
        </p>
      ) : null}

      <FilterSheet
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        control={control}
        {...(meta === undefined ? {} : { resultCount: meta.total })}
      />

      {/* Touching a chip changes the list and nothing else moves: without this the
          only sign that anything happened is visual. */}
      <p className="nvw-FilterHint-status" role="status">
        {meta === undefined ? "" : it.filters.resultsCount(meta.total)}
      </p>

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
            description={
              control.isEmpty
                ? it.search.emptyDescription
                : it.filters.noResults
            }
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

/** A page out of the link, read and not trusted: anything else means page one. */
function readPage(raw: string | null): number | undefined {
  if (raw === null) {
    return undefined;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : undefined;
}
