/**
 * Il rifiuto del fornitore, sopra tutto il pannello.
 *
 * Il gemello di `AdminUsageAlerts` del web: fuori dalle schede, perché un contatore che
 * dice «8 dollari su 10» mentre il fornitore ha già smesso di rispondere è peggio di
 * nessun contatore, e chi apre la coda delle proposte non apre la scheda dei consumi.
 */
import { StyleSheet, View } from "react-native";
import { Alert } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useAdminProviderUsage } from "@nutrevo/business-logic";
import { it } from "../i18n/it";

export function AdminUsageAlerts() {
  const { alerts } = useAdminProviderUsage();
  const words = it.adminUsage;

  if (alerts.length === 0) {
    return null;
  }

  return (
    <View style={styles.stack}>
      {alerts.map((alert) => (
        <Alert
          key={alert.service}
          tone="error"
          title={
            alert.kind === "exhausted"
              ? words.exhaustedTitle(alert.service)
              : words.refusedTitle(alert.service)
          }
          description={words.exhaustionDescription(
            alert.kind,
            alert.httpStatus,
            alert.at,
          )}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
});
