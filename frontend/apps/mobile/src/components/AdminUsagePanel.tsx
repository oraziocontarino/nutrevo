/**
 * I consumi, dentro il pannello: quanto ci costano i servizi esterni questo mese.
 *
 * Il gemello di `AdminUsagePanel` del web, e come lui non calcola niente: le somme e il
 * budget residuo li fa il server, e `useAdminProviderUsage` di business-logic dice quale
 * servizio ha un budget. La frase in cima dice che sono i *nostri* conti e non il saldo
 * del fornitore; il costo dichiarato e quello stimato stanno su due righe, mai in una
 * somma.
 */
import { StyleSheet, View } from "react-native";
import { Alert, Card, Skeleton } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  useAdminProviderUsage,
  type ProviderUsageView,
} from "@nutrevo/business-logic";
import { formatDateTime, formatInteger, it } from "../i18n/it";
import { DefinitionRow, Paragraph, Section } from "./Screen";

/** Un servizio, con le sue cifre. */
function ServiceCard({ usage }: { readonly usage: ProviderUsageView }) {
  const words = it.adminUsage;

  return (
    <Card>
      <Section title={words.serviceName(usage.service)}>
        <DefinitionRow
          label={words.callsLabel}
          value={formatInteger(usage.calls)}
        />
        <DefinitionRow
          label={words.failedLabel}
          value={formatInteger(usage.failedCalls)}
        />
        <DefinitionRow
          label={words.declaredLabel}
          value={words.money(usage.declaredCostUsd)}
        />
        <DefinitionRow
          label={words.estimatedLabel}
          value={words.money(usage.estimatedCostUsd)}
        />
        <DefinitionRow
          label={words.averageLabel}
          value={
            usage.averageCostUsd === null
              ? "–"
              : words.money(usage.averageCostUsd)
          }
        />
        <DefinitionRow
          label={words.lastCallLabel}
          value={
            usage.lastCallAt === null
              ? words.noCallsYet
              : formatDateTime(usage.lastCallAt)
          }
        />
        {usage.hasBudget &&
        usage.budgetUsd !== null &&
        usage.remainingUsd !== null ? (
          <>
            <DefinitionRow
              label={words.budgetLabel}
              value={words.money(usage.budgetUsd)}
            />
            <DefinitionRow
              label={words.remainingLabel}
              value={words.money(usage.remainingUsd)}
            />
          </>
        ) : (
          <Paragraph tone="muted">{words.noBudget}</Paragraph>
        )}
        {usage.uncostedCalls > 0 ? (
          <Paragraph tone="muted">
            {words.uncosted(usage.uncostedCalls)}
          </Paragraph>
        ) : null}
      </Section>
    </Card>
  );
}

export function AdminUsagePanel() {
  const { month, services, isLoading } = useAdminProviderUsage();
  const words = it.adminUsage;

  return (
    <View style={styles.stack}>
      <Alert
        tone="info"
        title={words.disclaimerTitle}
        description={words.disclaimer}
      />

      {isLoading || month === undefined ? (
        <Skeleton shape="block" lines={4} label={words.loading} />
      ) : (
        <>
          <Paragraph tone="muted">
            {words.monthLabel}: {words.monthName(month)}
          </Paragraph>
          {services.map((usage) => (
            <ServiceCard key={usage.service} usage={usage} />
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
});
