/**
 * The outcomes of an AI lookup, drawn — the mobile twin of the web's
 * `components/LookupPanel.tsx`.
 *
 * `LookupState` is a discriminated union of business-logic, and this component is
 * the `switch` over it: nothing is decided here, only shown. The screen that owns
 * the search passes the state in and says what «start again» means.
 *
 * The three things worth saying out loud, the same three as on the web:
 *
 * - `pending` is slow **by design** — the AI is reading pages on the web — so the
 *   wait says what is happening instead of spinning in silence.
 * - **«Non è tra questi» is not a fourth candidate.** It is a different request
 *   (`chooseNone()`), so it is a separate section with a heading of its own.
 *   Modelling it as a list item would mean inventing it an identifier.
 * - **A broken search is not an empty one**, and the four ways it breaks are not
 *   one way: `failed` reads `serverReason` — the contract's own key — and says
 *   what happened, inviting a retry only where retrying can change the answer.
 */
import { Linking, StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Button,
  Card,
  EmptyState,
  Spinner,
  TextField,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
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
import { useAppNavigation } from "../shell/routes";
import { Paragraph, Section } from "./Screen";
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
 * l'app web. Qui resta solo la traduzione della chiave che ne esce.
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
  const navigation = useAppNavigation();
  const retryLabel = origin === "scan" ? it.scan.reset : it.lookup.retry;

  /*
   * The jump out of a resolved search: announced once per search by the hook of
   * business-logic, and turned into a push here, because the navigator is the
   * one thing the web twin would not share.
   *
   * It is mounted on the panel rather than on the screen so that it covers the
   * second way a search resolves as well — choosing one of the candidates.
   */
  useOnLookupResolved(state, (productId) => {
    navigation.replace("Product", { productId });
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
          <View style={styles.waiting}>
            <Spinner label={it.lookup.pendingSpinner} size="lg" />
            <Section title={it.lookup.pendingTitle}>
              <Paragraph tone="muted">{it.lookup.pendingDescription}</Paragraph>
            </Section>
          </View>
        </Card>
      );

    case "resolved":
      return (
        <EmptyState
          title={it.lookup.resolvedTitle}
          description={it.lookup.resolvedDescription}
          action={
            <Button
              variant="primary"
              onPress={() => {
                navigation.replace("Product", { productId: state.productId });
              }}
            >
              {it.lookup.openProduct}
            </Button>
          }
        />
      );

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
      // La frase dipende dal motivo che il contratto porta: «non l'abbiamo
      // trovato» non è «non ci sembra cibo per animali».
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
            <Button variant="primary" onPress={onReset}>
              {retryLabel}
            </Button>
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
 */
function NameNeeded({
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
        <View style={styles.nameForm}>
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
          <Button
            variant="primary"
            onPress={() => {
              void onSubmit();
            }}
          >
            {it.lookup.nameNeeded.submit}
          </Button>
          <Button variant="secondary" onPress={onReset}>
            {retryLabel}
          </Button>
        </View>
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
  const navigation = useAppNavigation();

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
          <Button
            variant="secondary"
            onPress={() => {
              navigation.navigate("Tabs");
            }}
          >
            {it.lookup.goToCatalogue}
          </Button>
        )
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
    <View style={styles.panel}>
      <Section title={lookupCandidatesTitle(candidates.length)}>
        {/* Vedi il gemello web: con un candidato solo la domanda è «È questo il
            prodotto che cerchi?», e la riga sotto dice la via d'uscita. */}
        <Paragraph tone="muted">
          {lookupCandidatesDescription(candidates.length)}
        </Paragraph>
        <View
          accessibilityRole="list"
          accessibilityLabel={it.lookup.candidatesListLabel}
          style={styles.list}
        >
          {candidates.map((candidate) => (
            <Candidate
              key={candidate.candidateId}
              candidate={candidate}
              isChoosing={isChoosing}
              onChoose={() => {
                chooseCandidate(candidate.candidateId);
              }}
            />
          ))}
        </View>
      </Section>

      {/* Not a candidate: a different request, so a section of its own. */}
      <Section title={it.lookup.noneTitle}>
        <Paragraph tone="muted">{it.lookup.noneDescription}</Paragraph>
        <Button
          variant="secondary"
          isPending={isChoosing}
          onPress={() => {
            chooseNone();
          }}
        >
          {it.lookup.chooseNone}
        </Button>
      </Section>
    </View>
  );
}

function Candidate({
  candidate,
  isChoosing,
  onChoose,
}: {
  readonly candidate: ProductCandidate;
  readonly isChoosing: boolean;
  readonly onChoose: () => void;
}) {
  const name = `${candidate.brand} — ${candidate.name}`;

  return (
    <Card padding="md" elevation="sm">
      <View style={styles.candidate}>
        <Paragraph>{name}</Paragraph>
        <Paragraph tone="muted">{candidate.matchReason}</Paragraph>
        <Button
          variant="ghost"
          size="sm"
          onPress={() => {
            void Linking.openURL(candidate.sourceUrl);
          }}
        >
          {it.lookup.candidateSource}
        </Button>
        {/*
         * The label says *which* product is being chosen: three buttons all
         * reading «È questo» are three buttons with the same accessible name.
         */}
        <Button variant="primary" isPending={isChoosing} onPress={onChoose}>
          {`${it.lookup.chooseCandidate}: ${name}`}
        </Button>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.xl },
  waiting: { gap: spacing.md, alignItems: "center" },
  list: { gap: spacing.sm },
  candidate: { gap: spacing.sm },
  nameForm: { gap: spacing.md, alignSelf: "stretch" },
});
