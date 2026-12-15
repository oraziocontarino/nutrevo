/**
 * I bottoni dei fornitori, sotto il form di accesso e sotto quello di
 * registrazione.
 *
 * Erano lo stesso blocco scritto due volte. Due copie non sono un problema di
 * eleganza: sono due comportamenti diversi dal primo giorno in cui qualcuno ne
 * corregge una — e questo blocco contiene già la decisione più delicata delle
 * due schermate.
 *
 * **Si disegna solo per i fornitori di cui questo server ha davvero le chiavi**
 * (`useAuthProviders`): con l'elenco vuoto non compaiono né i bottoni né il
 * divisore, perché un «Accedi con Google» che non risponde è peggio della sua
 * assenza. Anche mentre l'elenco si carica non si disegna niente: un bottone che
 * compare un secondo dopo è meglio di uno che sparisce un secondo dopo.
 *
 * `start` restituisce dove andare e **è questo componente a portarci il
 * browser**: l'hook non può, deve compilare anche per un telefono. Un rifiuto è
 * del middleware: qui non se ne scrive niente.
 */
import { Button, Divider } from "@nutrevo/design-system/web";
import { useAuthProviders, useOAuthSignIn } from "@nutrevo/business-logic";
import type { OAuthProvider } from "@nutrevo/contracts";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import "../screens/screens.css";

export function OAuthProviderButtons() {
  const { providers, isLoading } = useAuthProviders();
  const { start, isStarting } = useOAuthSignIn();

  const signInWith = async (provider: OAuthProvider): Promise<void> => {
    // L'indirizzo assoluto della nostra rotta di ritorno, su questa stessa
    // origine: il server accetta solo i redirect che conosce, e il fornitore
    // rimanda l'utente esattamente a questa stringa.
    const redirectUri = new URL(
      paths.oauthCallback(provider),
      window.location.origin,
    ).toString();
    const outcome = await start(provider, redirectUri);
    if (outcome.ok) {
      window.location.assign(outcome.start.authorizationUrl);
    }
  };

  if (isLoading || providers.length === 0) {
    return null;
  }

  return (
    <section className="nvw-Screen-section">
      <Divider />
      <p className="nvw-Screen-text">{it.oauth.separator}</p>
      <div className="nvw-Screen-actions">
        {providers.map((provider) => (
          <Button
            key={provider}
            variant="secondary"
            isPending={isStarting}
            onPress={() => {
              void signInWith(provider);
            }}
          >
            {`${it.oauth.signInWith} ${it.oauth.providers[provider]}`}
          </Button>
        ))}
      </div>
    </section>
  );
}
