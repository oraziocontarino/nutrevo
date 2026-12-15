/**
 * Cronologia — what the reader has looked at, newest first, with the line they
 * can delete. The history is user data, kept in the RTK Query cache and never
 * copied into a slice.
 *
 * It is one of the two tabs of «I miei prodotti», so an anonymous reader lands
 * on it: `RequireAuth` wraps the body and **does not mount it** without a
 * session, because `useHistory` asks the server the moment it is mounted and
 * `/api/me/*` without a token is a 401 the reader never asked for. What they get
 * instead is the invitation, with the sentence that names *this* list — the
 * tabs stay usable underneath it.
 *
 * The frame and the heading belong to `MineScreen`: this is a panel, not a
 * screen of its own, and two scroll views one inside the other is the defect
 * that comes of forgetting it.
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
import { Section } from "../components/Screen";

export function HistoryScreen() {
  return (
    <RequireAuth signInTitle={it.auth.historyTitle}>
      {() => <HistoryList />}
    </RequireAuth>
  );
}

function HistoryList() {
  const navigation = useAppNavigation();
  const { entries, remove, pendingIds, isLoading } = useHistory();

  return (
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
            const title = productTitle(entry.product.brand, entry.product.name);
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
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
