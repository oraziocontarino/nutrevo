/**
 * The four outcomes of an AI lookup, drawn.
 *
 * `LookupState` is a discriminated union of business-logic, and this component is
 * the `switch` over it: nothing is decided here, only shown. The screen that owns
 * the search passes the state in and says what «start again» means.
 *
 * Two things are worth saying out loud, because they are the ones that get built
 * wrong:
 *
 * - `pending` is slow **by design** — the AI is reading pages on the web — so the
 *   wait says what is happening instead of spinning in silence.
 * - **«Non è tra questi» is not a fourth candidate.** It is a different request
 *   (`chooseNone()`), so it is a separate action, outside the list, with a heading
 *   and an explanation of its own. Modelling it as a list item would mean inventing
 *   it an identifier.
 * - **A broken search is not an empty one**, and the four ways it breaks are not
 *   one way: `failed` reads `serverReason` — the contract's own key — and says
 *   what happened, inviting a retry only where retrying can change the answer.
 */
import { Link, useNavigate } from "react-router-dom";
import { Controller } from "react-hook-form";
import {
  Button,
  Card,
  EmptyState,
  Spinner,
  TextField,
} from "@nutrevo/design-system/web";
import {
  lookupFailureView,
  useLookupCandidateSelection,
  useLookupNameForm,
  useOnLookupResolved,
} from "@nutrevo/business-logic";
import type { LookupOrigin, LookupState } from "@nutrevo/business-logic";
import type { ProductCandidate } from "@nutrevo/contracts";
import {
  lookupCandidatesDescription,
  lookupCandidatesTitle,
} from "@nutrevo/i18n";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import "./LookupPanel.css";
import { fieldMessageProps } from "../i18n/fieldMessage";

export type LookupPanelProps = {
  readonly state: LookupState;
  /** What the «try again» way out does: usually clearing the form. */
  readonly onReset: () => void;
  /** Da dove veniva la ricerca; per difetto una descrizione scritta. */
  readonly origin?: LookupOrigin;
  /**
   * Cosa fa chi scrive il nome quando il codice non ci dice niente (`name_needed`):
   * la ricerca riparte per nome tenendo il codice. Senza, il motivo si dice a parole
   * e basta: solo la schermata che ha un codice da tenere può rispondere alla domanda.
   */
  readonly onName?: (query: string) => void;
};

type FailedCopy = {
  readonly title: string;
  readonly description: string;
  readonly canRetry: boolean;
};

/**
 * Le parole di un fallimento.
 *
 * **Quali motivi invitino a riprovare non si decide qui**: è una decisione di
 * dominio, sta in `lookupFailureView` di business-logic e la condividiamo con
 * l'app mobile. Qui resta solo la traduzione della chiave che ne esce.
 */
function failedCopy(
  state: Extract<LookupState, { status: "failed" }>,
): FailedCopy {
  const { key, canRetry } = lookupFailureView(state);
  return { ...it.lookup.failed[key], canRetry };
}

export function LookupPanel({
  state,
  onReset,
  origin = "query",
  onName,
}: LookupPanelProps) {
  const navigate = useNavigate();
  /*
   * «Riprova» vuol dire due cose diverse a seconda di come si è arrivati qui, e
   * la via d'uscita è la stessa funzione: riaprire la fotocamera di là, svuotare
   * il modulo di qua.
   */
  const retryLabel = origin === "scan" ? it.scan.reset : it.lookup.retry;

  /*
   * The jump out of a resolved search: announced once per search by the hook of
   * business-logic, and turned into a route change here, because the route is
   * the one thing the mobile twin would not share.
   *
   * It is mounted on the panel rather than on the screen so that it covers the
   * second way a search resolves as well — choosing one of the candidates, whose
   * answer arrives in `CandidateChoice`, which hands it back to a panel of its
   * own.
   */
  useOnLookupResolved(state, (productId) => {
    void navigate(paths.product(productId), { replace: true });
  });

  switch (state.status) {
    case "idle":
      return null;

    case "submitting":
      return (
        <Card padding="lg">
          <Spinner label={it.lookup.submitting} />
        </Card>
      );

    case "pending":
      return (
        <Card padding="lg">
          <div className="nvw-LookupPanel-waiting">
            <Spinner label={it.lookup.pendingSpinner} size="lg" />
            <div>
              <h2 className="nvw-LookupPanel-heading">
                {it.lookup.pendingTitle}
              </h2>
              <p className="nvw-LookupPanel-text">
                {it.lookup.pendingDescription}
              </p>
            </div>
          </div>
        </Card>
      );

    case "resolved":
      return <Resolved productId={state.productId} />;

    case "candidates":
      return (
        <CandidateChoice
          lookupId={state.lookupId}
          candidates={state.candidates}
          onReset={onReset}
          origin={origin}
        />
      );

    case "notFound": {
      /*
       * Non un vicolo cieco: le due cose che si possono fare adesso stanno
       * tutt'e due sotto la frase, perché una sola delle due serve a chi ha
       * scritto e l'altra a chi ha scansionato, e indovinare chi è costerebbe
       * più di mostrarle entrambe.
       *
       * La frase dipende dal motivo che il contratto porta: «non l'abbiamo
       * trovato» non è «non ci sembra cibo per animali».
       */
      const copy = it.lookup.notFound[state.reason];

      if (state.reason === "name_needed" && onName !== undefined) {
        return (
          <NameNeeded
            title={copy.title}
            description={
              origin === "scan" ? copy.scanDescription : copy.description
            }
            onName={onName}
            onReset={onReset}
            retryLabel={retryLabel}
          />
        );
      }

      return (
        <EmptyState
          title={copy.title}
          description={
            origin === "scan" ? copy.scanDescription : copy.description
          }
          action={
            <div className="nvw-LookupPanel-actions">
              <Button variant="primary" onPress={onReset}>
                {retryLabel}
              </Button>
              <Link className="nvw-LookupPanel-openLink" to={paths.search}>
                {it.lookup.goToCatalogue}
              </Link>
            </div>
          }
        />
      );
    }

    case "failed":
      return (
        <Failed
          copy={failedCopy(state)}
          onReset={onReset}
          retryLabel={retryLabel}
        />
      );
  }
}

/**
 * «Come si chiama?» — la domanda che segue un codice vero che nessuno conosce.
 *
 * Un campo solo e un gesto solo. Chi non vuole scrivere ha comunque l'uscita di
 * sempre: scansionare un altro prodotto.
 *
 * Esportato perché serve anche a `ScanScreen` quando la lettura del fronte non
 * dà niente: la domanda è la stessa — «come si chiama?» — e un secondo modulo
 * vorrebbe dire due validazioni, di cui una un giorno smette di combaciare.
 */
export function NameNeeded({
  title,
  description,
  onName,
  onReset,
  retryLabel,
}: {
  readonly title: string;
  readonly description: string;
  readonly onName: (query: string) => void;
  readonly onReset: () => void;
  readonly retryLabel: string;
}) {
  const { control, onSubmit } = useLookupNameForm(onName);

  return (
    <EmptyState
      title={title}
      description={description}
      action={
        <form
          className="nvw-LookupPanel-nameForm"
          onSubmit={(event) => {
            void onSubmit(event);
          }}
        >
          <Controller
            control={control}
            name="query"
            render={({ field, fieldState }) => (
              <TextField
                label={it.lookup.nameNeeded.fieldLabel}
                placeholder={it.lookup.nameNeeded.fieldPlaceholder}
                value={field.value}
                onChange={field.onChange}
                isInvalid={fieldState.invalid}
                {...fieldMessageProps(fieldState.error)}
              />
            )}
          />
          <div className="nvw-LookupPanel-actions">
            <Button type="submit" variant="primary">
              {it.lookup.nameNeeded.submit}
            </Button>
            <Button variant="secondary" onPress={onReset}>
              {retryLabel}
            </Button>
          </div>
        </form>
      }
    />
  );
}

/**
 * Una ricerca che si è rotta, con la via d'uscita che ha senso per il suo motivo:
 * riprovare quando riprovare può cambiare l'esito, il catalogo quando no.
 */
function Failed({
  copy,
  onReset,
  retryLabel,
}: {
  readonly copy: FailedCopy;
  readonly onReset: () => void;
  readonly retryLabel: string;
}) {
  return (
    <EmptyState
      title={copy.title}
      description={copy.description}
      action={
        copy.canRetry ? (
          <Button variant="primary" onPress={onReset}>
            {retryLabel}
          </Button>
        ) : (
          <Link className="nvw-LookupPanel-openLink" to={paths.search}>
            {it.lookup.goToCatalogue}
          </Link>
        )
      }
    />
  );
}

/**
 * The lookup landed on one product: the reader goes to its sheet.
 *
 * The jump itself is `useOnLookupResolved`, mounted at the top of the panel. What
 * is left here is what the reader sees for the frame in between — and what still
 * works if the jump is refused.
 */
function Resolved({ productId }: { readonly productId: string }) {
  return (
    <EmptyState
      title={it.lookup.resolvedTitle}
      description={it.lookup.resolvedDescription}
      action={
        <Link
          className="nvw-LookupPanel-openLink"
          to={paths.product(productId)}
        >
          {it.lookup.openProduct}
        </Link>
      }
    />
  );
}

/**
 * The three candidates, and — separately — «non è tra questi».
 *
 * Choosing either way goes through the same request and gives back the same
 * `LookupState`, which can perfectly well be `pending` again: so as soon as the
 * choice has been made this hands the state straight back to `LookupPanel`.
 */
function CandidateChoice({
  lookupId,
  candidates,
  onReset,
  origin,
}: {
  readonly lookupId: string;
  readonly candidates: readonly ProductCandidate[];
  readonly onReset: () => void;
  readonly origin: LookupOrigin;
}) {
  const { state, chooseCandidate, chooseNone, isChoosing } =
    useLookupCandidateSelection(lookupId);

  if (state.status !== "idle") {
    return <LookupPanel state={state} onReset={onReset} origin={origin} />;
  }

  return (
    <div className="nvw-LookupPanel">
      <section aria-labelledby="nvw-candidates-heading">
        <h2 className="nvw-LookupPanel-heading" id="nvw-candidates-heading">
          {lookupCandidatesTitle(candidates.length)}
        </h2>
        {/* Una proposta sola non è una scelta fra tante: da quando solo un
            codice a barre è una certezza, un prodotto riconosciuto dalle parole
            arriva sempre così, anche quando ce n'è uno e combacia. */}
        <p className="nvw-LookupPanel-text">
          {lookupCandidatesDescription(candidates.length)}
        </p>

        <ul
          className="nvw-LookupPanel-candidates"
          aria-label={it.lookup.candidatesListLabel}
        >
          {candidates.map((candidate) => (
            <li key={candidate.candidateId}>
              <Card as="article" padding="md" elevation="sm">
                <div className="nvw-LookupPanel-candidate">
                  <div className="nvw-LookupPanel-candidateBody">
                    <p className="nvw-LookupPanel-candidateName">
                      {candidate.brand} — {candidate.name}
                    </p>
                    <p className="nvw-LookupPanel-text">
                      {candidate.matchReason}
                    </p>
                    <a
                      className="nvw-LookupPanel-source"
                      href={candidate.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      {it.lookup.candidateSource}
                    </a>
                  </div>
                  <Button
                    variant="primary"
                    isPending={isChoosing}
                    aria-label={`${it.lookup.chooseCandidate}: ${candidate.brand} — ${candidate.name}`}
                    onPress={() => {
                      chooseCandidate(candidate.candidateId);
                    }}
                  >
                    {it.lookup.chooseCandidate}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* Not a candidate: a different request, so a section of its own. */}
      <section
        className="nvw-LookupPanel-none"
        aria-labelledby="nvw-none-heading"
      >
        <h2 className="nvw-LookupPanel-heading" id="nvw-none-heading">
          {it.lookup.noneTitle}
        </h2>
        <p className="nvw-LookupPanel-text">{it.lookup.noneDescription}</p>
        <Button
          variant="secondary"
          isPending={isChoosing}
          onPress={() => {
            chooseNone();
          }}
        >
          {it.lookup.chooseNone}
        </Button>
      </section>
    </div>
  );
}
