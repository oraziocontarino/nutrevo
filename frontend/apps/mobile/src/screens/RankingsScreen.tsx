/**
 * Classifiche — the categories, and one category's ranking.
 *
 * Both screens only read: the server orders by `overallScore` and the client
 * neither sorts nor recomputes. `RankingRow` wants the whole accessible sentence
 * of its gauge, which the app writes because the words are the app's.
 *
 * **Only the animal filters here, and there is no sheet.** A ranking *is* the
 * pair (category, species), and the list of categories already enumerates both:
 * age, kind and needs would have nothing to narrow. The chosen animal lives in
 * the route's parameters, like every other filter of this application, so the
 * back button undoes it and a change of tab does not forget it.
 */
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  EmptyState,
  RankingRow,
  Skeleton,
  useTheme,
} from "@nutrevo/design-system/mobile";
import { radii, spacing, typography } from "@nutrevo/design-system/tokens";
import {
  useProductFilters,
  useRanking,
  useRankings,
} from "@nutrevo/business-logic";
import { toScoreBand } from "@nutrevo/contracts";
import { it, productCount, scoreAccessibleLabel, translate } from "../i18n/it";
import type { RootStackParamList, TabParamList } from "../shell/routes";
import { useAppNavigation } from "../shell/routes";
import { useRouteFilters } from "../shell/useRouteFilters";
import { FilterBar } from "../components/FilterBar";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export type RankingsScreenProps = BottomTabScreenProps<
  TabParamList,
  "RankingsTab"
>;

export function RankingsScreen({ route, navigation }: RankingsScreenProps) {
  const stack = useAppNavigation();
  const theme = useTheme();
  const { categories, isLoading } = useRankings();

  const { filters, setFilters } = useRouteFilters(
    route.params,
    navigation.setParams,
  );
  const control = useProductFilters({ value: filters, onChange: setFilters });
  const species = control.filters.species;

  // The whole selection is cleared, not just the animal: this screen shows only
  // the one chip, but a link arriving with more on it must not keep a filter
  // the reader has no way of seeing, let alone of taking off.
  const clear = useCallback(() => {
    control.clear();
  }, [control]);

  const shown =
    species === undefined
      ? categories
      : categories.filter((category) => category.species === species);

  return (
    <Screen>
      <ScreenHeader
        title={it.rankings.title}
        description={it.rankings.description}
      />

      <FilterBar
        {...(species === undefined ? {} : { species })}
        onToggleSpecies={control.toggleSpecies}
        isEmpty={control.isEmpty}
        onClear={clear}
      />

      <Text
        accessibilityLiveRegion="polite"
        style={[styles.status, { color: theme.colors.textMuted }]}
      >
        {isLoading ? "" : it.filters.resultsCount(shown.length)}
      </Text>

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={3} label={it.rankings.loading} />
        ) : shown.length === 0 ? (
          <EmptyState
            title={it.rankings.emptyTitle}
            description={
              species === undefined
                ? it.rankings.emptyDescription
                : it.filters.noResults
            }
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.rankings.listLabel}
            style={styles.list}
          >
            {shown.map((category) => {
              const title = `${translate.category(category.categoryKey)} · ${translate.species(category.species)}`;
              return (
                <Pressable
                  key={`${category.categoryKey}-${category.species}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, ${productCount(category.productCount)}`}
                  onPress={() => {
                    stack.navigate("Ranking", {
                      categoryKey: category.categoryKey,
                      species: category.species,
                    });
                  }}
                  style={[
                    styles.category,
                    {
                      backgroundColor: theme.colors.surfaceRaised,
                      borderColor: theme.colors.border,
                      borderWidth: theme.borderWidths.hairline,
                    },
                  ]}
                >
                  <Text style={[styles.title, { color: theme.colors.text }]}>
                    {title}
                  </Text>
                  <Text
                    style={[styles.meta, { color: theme.colors.textMuted }]}
                  >
                    {productCount(category.productCount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Section>
    </Screen>
  );
}

type RankingProps = NativeStackScreenProps<RootStackParamList, "Ranking">;

export function RankingScreen({ route }: RankingProps) {
  const navigation = useAppNavigation();
  const { categoryKey, species } = route.params;
  const { entries, isLoading } = useRanking(categoryKey, species);

  return (
    <Screen>
      {/* The heading names the pair, because the pair is what is being read. */}
      <ScreenHeader
        title={`${translate.category(categoryKey)} · ${translate.species(species)}`}
      />

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={5} label={it.rankings.loading} />
        ) : entries.length === 0 ? (
          <EmptyState
            title={it.rankings.rankingEmptyTitle}
            description={it.rankings.rankingEmptyDescription}
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.rankings.entriesLabel}
            style={styles.list}
          >
            {entries.map((entry) => (
              <RankingRow
                key={entry.product.id}
                position={entry.rank}
                name={entry.product.name}
                brand={entry.product.brand}
                score={entry.overallScore}
                grade={entry.grade}
                // The word of a score is `toScoreBand` of the contract, never a
                // map written here: the ranking sends the score and the letter.
                bandLabel={translate.band(toScoreBand(entry.overallScore))}
                scoreAccessibleLabel={scoreAccessibleLabel(
                  entry.overallScore,
                  entry.grade,
                  toScoreBand(entry.overallScore),
                )}
                {...(entry.product.imageUrl === undefined
                  ? {}
                  : { imageUrl: entry.product.imageUrl })}
                onPress={() => {
                  navigation.push("Product", { productId: entry.product.id });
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
  status: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  category: {
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.xxs,
    minHeight: 44,
    justifyContent: "center",
  },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  meta: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
});
