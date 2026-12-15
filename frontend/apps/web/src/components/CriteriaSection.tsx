/**
 * The criteria of an evaluation, split in Positivo and Negativo.
 *
 * Everything drawn here was decided by the contract: `direction` picks the section,
 * `level` the dot, `measured` the number and `scale` the bands of the bar. Nothing
 * is recomputed and no threshold is written here — the only work is turning keys
 * and numbers into Italian.
 */
import { useState } from "react";
import { CriterionRow } from "@nutrevo/design-system/web";
import type { ScaleBarProps } from "@nutrevo/design-system/web";
import { criterionScaleOf } from "@nutrevo/business-logic";
import type { ExplanationRow } from "@nutrevo/business-logic";
import {
  formatMeasurement,
  it,
  scaleAccessibleLabel,
  translate,
} from "../i18n/it";
import "../screens/screens.css";

/**
 * The bar of a criterion, or nothing when the label did not say enough to draw one.
 *
 * **Le primitive della barra arrivano da `criterionScaleOf`** di business-logic,
 * condivise con l'app gemella: qui restano il simbolo dell'unità e la frase che
 * lo screen reader legge, che sono parole e non numeri.
 */
function scaleOf(row: ExplanationRow): ScaleBarProps | undefined {
  const scale = criterionScaleOf(row);
  if (scale === undefined || row.measured === null) {
    return undefined;
  }
  const valueLabel = formatMeasurement(row.measured.value, row.measured.unit);
  const unit = row.measured.unit === "percent" ? "%" : undefined;
  return {
    ...scale,
    ...(unit === undefined ? {} : { unit }),
    accessibleLabel: scaleAccessibleLabel(row.criterion, valueLabel, row.level),
  };
}

function Criterion({ row }: { readonly row: ExplanationRow }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const scale = scaleOf(row);

  return (
    <CriterionRow
      label={translate.criterion(row.criterion)}
      subtitle={translate.criterionLabel(row.labelKey)}
      valueLabel={
        row.measured === null
          ? it.product.constituents.undeclared
          : formatMeasurement(row.measured.value, row.measured.unit)
      }
      level={row.level}
      levelLabel={translate.level(row.level)}
      direction={row.direction}
      isExpanded={isExpanded}
      onExpandedChange={setIsExpanded}
      {...(scale === undefined ? {} : { scale })}
    />
  );
}

export function CriteriaSection({
  title,
  rows,
}: {
  readonly title: string;
  readonly rows: readonly ExplanationRow[];
}) {
  return (
    <section className="nvw-Screen-section">
      <h2 className="nvw-Screen-sectionTitle">{title}</h2>
      {rows.length === 0 ? (
        <p className="nvw-Screen-text">{it.product.criteriaEmpty}</p>
      ) : (
        <ul className="nvw-Screen-list">
          {rows.map((row) => (
            <li key={row.criterion}>
              <Criterion row={row} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
