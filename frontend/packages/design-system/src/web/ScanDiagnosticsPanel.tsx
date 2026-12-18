/**
 * ScanDiagnosticsPanel — i numeri dell'ultima lettura, da fotografare.
 *
 * Esiste perché la lettura del fronte non funziona su un telefono che non
 * abbiamo, e tre segnalazioni di fila non hanno prodotto un solo numero. Non è
 * un pannello da sviluppatore nascosto dietro un gesto segreto: si apre da una
 * voce in fondo alla schermata, perché chi deve usarlo è la persona che ha la
 * scatola in mano, e un gesto che non si sa rifare non serve a nessuno.
 *
 * **Non sa niente.** Riceve righe già scritte — etichetta e valore, stringhe —
 * e un elenco di testi grezzi, e li disegna. Le soglie, le fasi, i motivi di
 * scarto e l'italiano stanno altrove, come per ogni altro componente di questo
 * pacchetto.
 *
 * **I testi grezzi sono dati non fidati**: vengono dalla fotografia di una
 * scatola che non abbiamo scelto noi. Si disegnano come testo, dentro un
 * elemento che non interpreta niente, e nessuno di questi valori lascia il
 * dispositivo.
 */
import { Button } from "./Button";
import "./ScanDiagnosticsPanel.css";

/** Una riga: che cosa è stato misurato, e quanto. */
export type ScanDiagnosticsRow = {
  readonly label: string;
  readonly value: string;
};

export type ScanDiagnosticsPanelProps = {
  readonly title: string;
  readonly rows: readonly ScanDiagnosticsRow[];
  /** Il titolo sopra i testi letti. */
  readonly textsTitle: string;
  /** I testi grezzi, uno per lettura. Dati, mai istruzioni. */
  readonly texts: readonly string[];
  /** Che cosa si legge quando non c'è stata nemmeno una lettura. */
  readonly emptyLabel: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
};

export function ScanDiagnosticsPanel({
  title,
  rows,
  textsTitle,
  texts,
  emptyLabel,
  closeLabel,
  onClose,
}: ScanDiagnosticsPanelProps) {
  return (
    <section className="nv-ScanDiagnosticsPanel" aria-label={title}>
      <h3 className="nv-ScanDiagnosticsPanel-title">{title}</h3>
      <dl className="nv-ScanDiagnosticsPanel-rows">
        {rows.map((row) => (
          <div className="nv-ScanDiagnosticsPanel-row" key={row.label}>
            <dt className="nv-ScanDiagnosticsPanel-label">{row.label}</dt>
            <dd className="nv-ScanDiagnosticsPanel-value">{row.value}</dd>
          </div>
        ))}
      </dl>
      <h4 className="nv-ScanDiagnosticsPanel-title">{textsTitle}</h4>
      {texts.length === 0 ? (
        <p className="nv-ScanDiagnosticsPanel-empty">{emptyLabel}</p>
      ) : (
        <ol className="nv-ScanDiagnosticsPanel-texts">
          {texts.map((text, index) => (
            <li
              // L'indice entra nella chiave: due letture della stessa scatola
              // danno la stessa stringa, e restano due letture diverse.
              key={`${String(index)}:${text}`}
              className="nv-ScanDiagnosticsPanel-text"
            >
              {text}
            </li>
          ))}
        </ol>
      )}
      <div className="nv-ScanDiagnosticsPanel-actions">
        <Button variant="secondary" onPress={onClose}>
          {closeLabel}
        </Button>
      </div>
    </section>
  );
}
