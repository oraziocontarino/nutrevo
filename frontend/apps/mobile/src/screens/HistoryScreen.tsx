/**
 * Cronologia — what the reader has looked at, newest first, with the line they
 * can delete. The history is user data, kept in the RTK Query cache and never
 * copied into a slice.
 *
 * It is a tab, so an anonymous reader lands on it: `RequireAuth` wraps the body
 * and **does not mount it** without a session, because `useHistory` asks the
 * server the moment it is mounted and `/api/me/*` without a token is a 401 the
 * reader never asked for.
 */
import { StyleSheet, View } from "react-native";
import { Button, EmptyState, Skeleton } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useHistory } from "@nutrevo/business-logic";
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

export function HistoryScreen() {
  return <RequireAuth>{() => <HistoryList />}</RequireAuth>;
}

function HistoryList() {
  const navigation = useAppNavigation();
  const { entries, remove, pendingIds, isLoading } = useHistory();

  return (
    <Screen>
      <ScreenHeader
        title={it.history.title}
        description={it.history.description}
      />

      <Section>
        {isLoading ? (
          <Skeleton shape="block" lines={3} label={it.history.loading} />
        ) : entries.length === 0 ? (
          <EmptyState
            title={it.history.emptyTitle}
            description={it.history.emptyDescription}
          />
        ) : (
          <View
            accessibilityRole="list"
            accessibilityLabel={it.history.listLabel}
            style={styles.list}
          >
            {entries.map((entry) => {
              const title = productTitle(
                entry.product.brand,
                entry.product.name,
              );
              return (
                <ProductRow
                  key={entry.id}
                  title={title}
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
                  onPress={() => {
                    navigation.navigate("Product", {
                      productId: entry.product.id,
                    });
                  }}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      isPending={pendingIds.includes(entry.id)}
                      onPress={() => {
                        remove(entry.id);
                      }}
                    >
                      {`${it.history.remove}: ${title}`}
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
