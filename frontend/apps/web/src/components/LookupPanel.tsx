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
import { Button, Card, EmptyState, Spinner } from "@nutrevo/design-system/web";
import {
  useLookupCandidateSelection,
  useOnLookupResolved,
} from "@nutrevo/business-logic";
import type { LookupState } from "@nutrevo/business-logic";
import type { LookupFailureReason, ProductCandidate } from "@nutrevo/contracts";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import "./LookupPanel.css";

export type LookupPanelProps = {
  readonly state: LookupState;
  /** What the «try again» way out does: usually clearing the form. */
  readonly onReset: () => void;
};

/**
 * I quattro motivi di fallimento del contratto, più il ripiego, e quali due
 * invitano a riprovare.
 *
 * `reason` dice **chi** si è arreso (il client dopo le sue letture, la richiesta
 * rifiutata, il server), `serverReason` **perché**: è il motivo del contratto, ed
 * è quello che l'utente deve leggere. Tenerli separati è il motivo per cui la
 * variante `failed` esiste.
 */
const RETRYABLE_SERVER_REASONS: readonly LookupFailureReason[] = [
  "timeout",
  "ai_unavailable",
];

type FailedCopy = {
  readonly title: string;
  readonly description: string;
  readonly canRetry: boolean;
};

function failedCopy(
  state: Extract<LookupState, { status: "failed" }>,
): FailedCopy {
  if (state.reason === "server") {
    const key = state.serverReason ?? "unknown";
    return {
      ...it.lookup.failed[key],
      canRetry:
        state.serverReason !== undefined &&
        RETRYABLE_SERVER_REASONS.includes(state.serverReason),
    };
  }
  // The client gave up on its own, or the request was refused: in both cases
  // asking again is the sensible way out.
  const key = state.reason === "timeout" ? "timeout" : "unknown";
  return { ...it.lookup.failed[key], canRetry: true };
}

export function LookupPanel({ state, onReset }: LookupPanelProps) {
  const navigate = useNavigate();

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
        />
      );

    case "notFound":
      return (
        <EmptyState
          title={it.lookup.notFoundTitle}
          description={it.lookup.notFoundDescription}
          action={
            <Button variant="primary" onPress={onReset}>
              {it.lookup.retry}
            </Button>
          }
        />
      );

    case "failed":
      return <Failed copy={failedCopy(state)} onReset={onReset} />;
  }
}

/**
 * Una ricerca che si è rotta, con la via d'uscita che ha senso per il suo motivo:
 * riprovare quando riprovare può cambiare l'esito, il catalogo quando no.
 */
function Failed({
  copy,
  onReset,
}: {
  readonly copy: FailedCopy;
  readonly onReset: () => void;
}) {
  return (
    <EmptyState
      title={copy.title}
      description={copy.description}
      action={
        copy.canRetry ? (
          <Button variant="primary" onPress={onReset}>
            {it.lookup.retry}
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
}: {
  readonly lookupId: string;
  readonly candidates: readonly ProductCandidate[];
  readonly onReset: () => void;
}) {
  const { state, chooseCandidate, chooseNone, isChoosing } =
    useLookupCandidateSelection(lookupId);

  if (state.status !== "idle") {
    return <LookupPanel state={state} onReset={onReset} />;
  }

  return (
    <div className="nvw-LookupPanel">
      <section aria-labelledby="nvw-candidates-heading">
        <h2 className="nvw-LookupPanel-heading" id="nvw-candidates-heading">
          {it.lookup.candidatesTitle}
        </h2>
        <p className="nvw-LookupPanel-text">
          {it.lookup.candidatesDescription}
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
