/**
 * Cerca — the catalogue first, the AI second. The same hooks as the web screen
 * of the same name, mounted in the mobile components.
 *
 * `useProductSearch` already debounces and skips the empty query: the screen
 * only owns what the reader typed. When the catalogue has nothing, the way out
 * is the AI lookup, which carries the same words over to its own screen.
 *
 * **The filters live in the route's parameters, and that is the structure of
 * this file.** They are the phone's query string: the hardware back button
 * undoes one, a remount loses nothing, and the selection is written and read
 * back by `productFilters.ts` — the very module the web calls, so the two
 * platforms cannot end up with two serialisations of the same choice.
 * `useRouteFilters` is the small piece of navigation plumbing in between, and
 * `useProductFilters` holds no state of its own on purpose.
 *
 * The species suggested by the reader's dietary preferences is
 * `useSuggestedSpecies`, the very hook the web screen mounts: it is the
 * application deciding something, so it goes in through `replaceFilters` and the
 * back button never has to undo it.
 */
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Button,
  EmptyState,
  SearchField,
  Skeleton,
  useTheme,
} from "@nutrevo/design-system/mobile";
import { spacing, typography } from "@nutrevo/design-system/tokens";
import {
  useProductFilters,
  useProductSearch,
  useSuggestedSpecies,
  type ProductFilters,
} from "@nutrevo/business-logic";
import { it, productTitle, translate } from "../i18n/it";
import type { TabParamList } from "../shell/routes";
import { useAppNavigation } from "../shell/routes";
import { useRouteFilters } from "../shell/useRouteFilters";
import { FilterBar } from "../components/FilterBar";
import { FilterSheet } from "../components/FilterSheet";
import { ProductLinkRow } from "../components/ProductRow";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export type SearchScreenProps = BottomTabScreenProps<TabParamList, "SearchTab">;

export function SearchScreen({ route, navigation }: SearchScreenProps) {
  const stack = useAppNavigation();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [isSheetOpen, setSheetOpen] = useState(false);

  const { filters, setFilters, replaceFilters } = useRouteFilters(
    route.params,
    navigation.setParams,
  );
  const control = useProductFilters({ value: filters, onChange: setFilters });

  // ── The species suggested by the reader's own preferences ───────────────────
  // The same hook the web screen mounts: applied once, only on an empty bar, and
  // said out loud. The only difference is where the filters are written back to.
  const onApplySuggestion = useCallback(
    (next: ProductFilters, replace: boolean) => {
      if (replace) {
        replaceFilters(next);
      } else {
        setFilters(next);
      }
    },
    [replaceFilters, setFilters],
  );
  const suggestion = useSuggestedSpecies({
    value: filters,
    onApply: onApplySuggestion,
  });

  const clearFilters = (): void => {
    suggestion.dismiss();
    control.clear();
  };

  const { results, meta, isFetching, isEmpty } = useProductSearch(query, {
    filters,
  });

  const goToLookup = (): void => {
    stack.navigate("Lookup", { query: query.trim() });
  };

  return (
    <Screen>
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

      {/* Applying a filter in silence is worse than not applying it: whoever does
          not understand why results are missing blames the application. */}
      {suggestion.isApplied && suggestion.species !== undefined ? (
        <View style={styles.hint}>
          <Text style={[styles.hintText, { color: theme.colors.textMuted }]}>
            {it.filters.fromPreferences(translate.species(suggestion.species))}
          </Text>
          <Button variant="ghost" size="sm" onPress={clearFilters}>
            {it.filters.removeFromPreferences}
          </Button>
        </View>
      ) : null}

      <FilterSheet
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        control={control}
        safeAreaInset={insets.bottom}
        {...(meta === undefined ? {} : { resultCount: meta.total })}
      />

      {/* Touching a chip changes the list and nothing else moves: without this
          the only sign that anything happened is visual. */}
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.status, { color: theme.colors.textMuted }]}
      >
        {meta === undefined ? "" : it.filters.resultsCount(meta.total)}
      </Text>

      <Section>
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
          <View
            accessibilityRole="list"
            accessibilityLabel={it.search.resultsLabel}
            style={styles.list}
          >
            {results.map((product) => (
              <ProductLinkRow
                key={product.id}
                title={productTitle(product.brand, product.name)}
                tags={[
                  translate.species(product.species),
                  translate.productForm(product.form),
                  translate.category(product.category),
                ]}
                onPress={() => {
                  stack.navigate("Product", { productId: product.id });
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
  hint: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  hintText: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  status: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
});
