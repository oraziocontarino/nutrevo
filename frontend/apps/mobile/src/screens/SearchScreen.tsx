/**
 * Cerca — the catalogue first, the AI second. The same hook as the web screen of
 * the same name, mounted in the mobile components.
 *
 * `useProductSearch` already debounces and skips the empty query: the screen only
 * owns what the reader typed. When the catalogue has nothing, the way out is the
 * AI lookup, which carries the same words over to its own screen.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Button,
  EmptyState,
  SearchField,
  Skeleton,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useProductSearch } from "@nutrevo/business-logic";
import { it, productTitle, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { ProductLinkRow } from "../components/ProductRow";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export function SearchScreen() {
  const navigation = useAppNavigation();
  const [query, setQuery] = useState("");
  const { results, isFetching, isEmpty } = useProductSearch(query);

  const goToLookup = (): void => {
    navigation.navigate("Lookup", { query: query.trim() });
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
            description={it.search.emptyDescription}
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
                  navigation.navigate("Product", { productId: product.id });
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
