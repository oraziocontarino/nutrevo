/**
 * I consumi, dentro il pannello: quanto ci costano i servizi esterni questo mese.
 *
 * Non calcola niente. Le somme le fa il server, il budget residuo pure, e `useAdminProviderUsage`
 * di business-logic dice quale servizio ha un budget e quale no: l'app gemella monta lo
 * stesso hook con i suoi componenti.
 *
 * **La frase in cima non è decorazione.** Dice che i numeri sono i *nostri* conti e non
 * il saldo del fornitore, e che ripartono da zero se il database viene ripulito:
 * senza, una cifra così ordinata sembrerebbe il credito che resta, e non lo è. Il costo
 * dichiarato dal fornitore e quello stimato da noi stanno su due righe, mai in una somma.
 */
import { useId } from "react";
import { Alert, Card, Skeleton } from "@nutrevo/design-system/web";
import {
  useAdminProviderUsage,
  type ProviderUsageView,
} from "@nutrevo/business-logic";
import { formatDateTime, formatInteger, it } from "../i18n/it";
import "../screens/screens.css";

/** Un servizio, con le sue cifre. */
function ServiceCard({ usage }: { readonly usage: ProviderUsageView }) {
  const words = it.adminUsage;
  const headingId = useId();

  return (
    <Card as="div">
      <section aria-labelledby={headingId}>
        <h3 id={headingId} className="nvw-Screen-sectionTitle">
          {words.serviceName(usage.service)}
        </h3>
        <dl className="nvw-Screen-definitions">
          <dt>{words.callsLabel}</dt>
          <dd>{formatInteger(usage.calls)}</dd>
          <dt>{words.failedLabel}</dt>
          <dd>{formatInteger(usage.failedCalls)}</dd>
          <dt>{words.declaredLabel}</dt>
          <dd>{words.money(usage.declaredCostUsd)}</dd>
          <dt>{words.estimatedLabel}</dt>
          <dd>{words.money(usage.estimatedCostUsd)}</dd>
          <dt>{words.averageLabel}</dt>
          <dd>
            {usage.averageCostUsd === null
              ? "–"
              : words.money(usage.averageCostUsd)}
          </dd>
          <dt>{words.lastCallLabel}</dt>
          <dd>
            {usage.lastCallAt === null
              ? words.noCallsYet
              : formatDateTime(usage.lastCallAt)}
          </dd>
          {usage.hasBudget &&
          usage.budgetUsd !== null &&
          usage.remainingUsd !== null ? (
            <>
              <dt>{words.budgetLabel}</dt>
              <dd>{words.money(usage.budgetUsd)}</dd>
              <dt>{words.remainingLabel}</dt>
              <dd>{words.money(usage.remainingUsd)}</dd>
            </>
          ) : null}
        </dl>
        {usage.hasBudget ? null : (
          <p className="nvw-Screen-text">{words.noBudget}</p>
        )}
        {usage.uncostedCalls > 0 ? (
          <p className="nvw-Screen-text">
            {words.uncosted(usage.uncostedCalls)}
          </p>
        ) : null}
      </section>
    </Card>
  );
}

export function AdminUsagePanel() {
  const { month, services, isLoading } = useAdminProviderUsage();
  const words = it.adminUsage;

  return (
    <>
      <Alert
        tone="info"
        title={words.disclaimerTitle}
        description={words.disclaimer}
      />

      {isLoading || month === undefined ? (
        <Skeleton shape="block" lines={4} label={words.loading} />
      ) : (
        <>
          <p className="nvw-Screen-text nvw-Screen-section">
            {words.monthLabel}: {words.monthName(month)}
          </p>
          <div className="nvw-Screen-list">
            {services.map((usage) => (
              <ServiceCard key={usage.service} usage={usage} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
