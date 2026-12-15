/**
 * AdditiveCard — an additive as it appears in a list: code, name, description,
 * category, risk.
 *
 * The risk is a word and a dot, never a dot alone. The mapping risk → colour is
 * presentation and lives in the stylesheet; the risk itself is decided in
 * contracts/src/domain and arrives as a string literal.
 */
import { Button } from "react-aria-components";
import "./AdditiveCard.css";
import type { AdditiveRisk } from "./types";

export type AdditiveCardProps = {
  /** The E number or equivalent code: "E320". */
  readonly code: string;
  readonly name: string;
  readonly description: string;
  /** The category, already translated: "Antiossidante". */
  readonly categoryLabel: string;
  readonly risk: AdditiveRisk;
  /** The word of the risk, already translated: "Rischio moderato". */
  readonly riskLabel: string;
  /** The accessible name of the action, e.g. "Apri la scheda di E320". */
  readonly openLabel: string;
  /** Omit it and the card is not actionable. */
  readonly onOpen?: () => void;
};

export function AdditiveCard({
  code,
  name,
  description,
  categoryLabel,
  risk,
  riskLabel,
  openLabel,
  onOpen,
}: AdditiveCardProps) {
  return (
    <article className={`nv-AdditiveCard nv-AdditiveCard--${risk}`}>
      <header className="nv-AdditiveCard-header">
        <span className="nv-AdditiveCard-code">{code}</span>
        <h3 className="nv-AdditiveCard-name">{name}</h3>
        <span className="nv-AdditiveCard-category">{categoryLabel}</span>
      </header>

      <p className="nv-AdditiveCard-description">{description}</p>

      <footer className="nv-AdditiveCard-footer">
        <span className="nv-AdditiveCard-risk">
          <span className="nv-AdditiveCard-dot" aria-hidden="true" />
          {riskLabel}
        </span>
        {onOpen === undefined ? null : (
          <Button className="nv-AdditiveCard-open" onPress={onOpen}>
            {openLabel}
          </Button>
        )}
      </footer>
    </article>
  );
}
