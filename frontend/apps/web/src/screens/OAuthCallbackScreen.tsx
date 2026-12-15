/**
 * Il ritorno dal fornitore — `code` e `state` nella query, e una sola chiamata.
 *
 * **Una sola**, davvero: in sviluppo React monta due volte ogni componente, e un
 * `code` OAuth si spende una volta sola — la seconda chiamata tornerebbe un
 * rifiuto e la pagina direbbe che l'accesso è fallito quando invece era riuscito.
 * La guardia è un `ref`, non un `setTimeout`: un ritardo non è una garanzia, è una
 * scommessa sul tempo che ci mette il browser.
 *
 * Tre esiti, e due sono in whitelist perché li spiega questa pagina:
 *   · `400 oauth_state_invalid` — la risposta non corrisponde alla richiesta: si
 *     ricomincia dall'accesso, ed è l'unica cosa da fare;
 *   · `409 email_taken` — **non è un errore**: il fornitore non ha dichiarato
 *     *verificata* quell'email, quindi non la colleghiamo a un account che esiste
 *     già, perché sarebbe il modo più semplice di prendersi l'account altrui. Si
 *     entra con la password e si collega il fornitore dal profilo.
 * Tutto il resto resta al middleware.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Alert, Button, Spinner } from "@nutrevo/design-system/web";
import { useOAuthSignIn } from "@nutrevo/business-logic";
import { OAuthProviderSchema } from "@nutrevo/contracts";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import "./screens.css";

/** Quello che questa pagina ha da dire, una volta finita. */
type Outcome = "working" | "state_invalid" | "email_taken" | "handled";

export function OAuthCallbackScreen() {
  const navigate = useNavigate();
  const { provider: providerParam } = useParams();
  const [searchParams] = useSearchParams();
  const { complete, isCompleting } = useOAuthSignIn();

  const [outcome, setOutcome] = useState<Outcome>("working");
  const attempted = useRef(false);

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  useEffect(() => {
    if (attempted.current) {
      return;
    }
    attempted.current = true;

    const parsed = OAuthProviderSchema.safeParse(providerParam);
    if (!parsed.success || code === null || state === null) {
      // Un ritorno senza fornitore riconosciuto, senza codice o senza `state` non
      // è un ritorno: è un indirizzo scritto a mano. Si ricomincia, come per uno
      // `state` che non combacia.
      setOutcome("state_invalid");
      return;
    }
    const provider = parsed.data;

    const run = async (): Promise<void> => {
      const result = await complete(provider, {
        code,
        state,
        // Lo stesso indirizzo con cui l'autorizzazione è partita, ricostruito e non
        // letto da `location.href`: lì ci sarebbe anche la query.
        redirectUri: new URL(
          paths.oauthCallback(provider),
          window.location.origin,
        ).toString(),
      });

      if (result.ok) {
        void navigate(paths.search, { replace: true });
        return;
      }
      if (result.code === "oauth_state_invalid") {
        setOutcome("state_invalid");
        return;
      }
      if (result.code === "email_taken") {
        setOutcome("email_taken");
        return;
      }
      // Qualunque altro rifiuto l'ha già mostrato il middleware: qui si smette di
      // girare e si lascia la via d'uscita.
      setOutcome("handled");
    };

    void run();
  }, [code, complete, navigate, providerParam, state]);

  if (outcome === "working" || isCompleting) {
    return <Spinner label={it.oauth.completing} />;
  }

  return (
    <>
      {outcome === "email_taken" ? (
        <Alert
          tone="info"
          title={it.oauth.emailTakenTitle}
          description={it.oauth.emailTakenDescription}
        />
      ) : (
        <Alert
          tone="warning"
          title={it.oauth.stateInvalidTitle}
          description={it.oauth.stateInvalidDescription}
        />
      )}

      <div className="nvw-Screen-actions">
        <Button
          onPress={() => {
            void navigate(paths.login, { replace: true });
          }}
        >
          {outcome === "email_taken" ? it.nav.login : it.oauth.retry}
        </Button>
      </div>
    </>
  );
}
