/**
 * Il rifiuto del fornitore, sopra tutto il pannello.
 *
 * Sta fuori dalle schede apposta: un contatore che dice «8 dollari su 10» mentre il
 * fornitore ha già smesso di rispondere è peggio di nessun contatore, e chi apre la
 * coda delle proposte non apre la scheda dei consumi. Il 402 di Exa è un fatto, non una
 * stima: per questo si vede qualunque scheda sia aperta.
 */
import { Alert } from "@nutrevo/design-system/web";
import { useAdminProviderUsage } from "@nutrevo/business-logic";
import { it } from "../i18n/it";

export function AdminUsageAlerts() {
  const { alerts } = useAdminProviderUsage();
  const words = it.adminUsage;

  return (
    <>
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
    </>
  );
}
