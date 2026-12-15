/**
 * Classifiche — the categories, and one category's ranking.
 *
 * Both screens only read: the server orders by `overallScore` and the client
 * neither sorts nor recomputes. `RankingRow` wants the whole accessible sentence
 * of its gauge, which the app writes because the words are the app's.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  EmptyState,
  RankingRow,
  Skeleton,
  useTheme,
} from "@nutrevo/design-system/mobile";
import { radii, spacing, typography } from "@nutrevo/design-system/tokens";
import { useRanking, useRankings } from "@nutrevo/business-logic";
import { toScoreBand } from "@nutrevo/contracts";
import { it, productCount, scoreAccessibleLabel, translate } from "../i18n/it";
import type { RootStackParamList } from "../shell/routes";
import { useAppNavigation } from "../shell/routes";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export function RankingsScreen() {
  const navigation = useAppNavigation();
  const theme = useTheme();
  const { categories, isLoading } = useRankings();

  return (
    <Screen>
      <ScreenHeader
        title={it.rankings.title}
        description={it.rankings.description}
      />

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={3} label={it.rankings.loading} />
        ) : categories.length === 0 ? (
          <EmptyState
            title={it.rankings.emptyTitle}
            description={it.rankings.emptyDescription}
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.rankings.listLabel}
            style={styles.list}
          >
            {categories.map((category) => {
              const title = `${translate.category(category.categoryKey)} · ${translate.species(category.species)}`;
              return (
                <Pressable
                  key={`${category.categoryKey}-${category.species}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, ${productCount(category.productCount)}`}
                  onPress={() => {
                    navigation.navigate("Ranking", {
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
