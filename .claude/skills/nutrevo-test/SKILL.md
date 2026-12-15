---
name: nutrevo-test
description: Usa in Nutrevo sempre, prima di scrivere codice e prima di dire fatto. Dice cosa si prova con Vitest (regole pure dei contratti, repository e servizi del backend con mongodb-memory-server, api-client e middleware degli errori, hook di business-logic) e cosa con Playwright headless a API tutte finte, dove va ogni test, quali sono i percorsi end-to-end obbligatori (prodotto a database, ricerca AI risolta, tre candidati, «non è tra questi», not_found, proposta di modifica, approvazione e rifiuto, errore 500, 401 che chiude la sessione, scansione di un codice a barre, scheda di un additivo, espansione di un criterio con la sua barra, preferiti, classifica di una categoria, alternative di un prodotto), come si scrive un test che non è instabile (niente waitForTimeout, selettori per ruolo e nome accessibile), cosa deve essere verde per tipo di attività e cosa fa npm run verify.
---

# Nutrevo — test

Nessun test parla con un backend vero. `npm run verify` è **il cancello**: tipi, lint, allineamento dei contratti, test di unità e test end-to-end. È quello che deve essere verde prima di un commit.

## Che cosa si prova e dove

| Livello | Strumento | Dove | Cosa |
|---|---|---|---|
| Unità, regole pure | Vitest | `contracts/src/domain/*.test.ts` | punteggio, voto, soglie: **test di tabella** |
| Unità, backend | Vitest + `mongodb-memory-server` | `backend/src/**/*.test.ts` | repository, servizi, `lookupService` con il fornitore AI finto |
| Unità, client | Vitest | `frontend/packages/api-client/src/**/*.test.ts` | `normalize`, whitelist, middleware degli errori |
| Unità, hook | Vitest | `frontend/packages/business-logic/src/**/*.test.ts` | gli hook condivisi, con lo store vero e i finti |
| End-to-end | Playwright **headless**, tutte le API finte | `frontend/apps/web/e2e/tests/` | i percorsi dell'utente |

Comandi: `npm run test:unit` · `npm run test:e2e` · `npm run verify`.

## Come si sceglie il livello
- Una regola di dominio (pesi, soglie, fasce, punteggio → voto e fascia verbale) → **unità in `contracts/src/domain/`**, senza React e senza Mongo. La prova il backend che la usa *e* il frontend che la spiega.
- Il motore di punteggio → **test di tabella** e, obbligatorio, il test che prova che **stessa ricetta ⇒ stesso punteggio**.
- Un repository → **unità con `mongodb-memory-server`**, mai contro `db_nutrevo` (non esiste un database di prova: la convenzione è un database per progetto). Si prova anche la conversione `_id` ↔ `id`.
- `lookupService` → **unità con `fakeAiProvider`**: i quattro esiti (`resolved`, `candidates`, `not_found`, `pending`) e lo scarto di una risposta AI che non passa lo schema Zod.
- Il middleware degli errori e la whitelist → **unità**: si costruisce l'azione rifiutata e si verifica cosa fa il middleware. **Ogni voce di whitelist ha il suo test**, altrimenti nessuno si accorge quando smette di combaciare.
- «L'utente cerca un prodotto e ottiene una valutazione» → **end-to-end**.
- Uno schema Zod non si prova da solo: si prova attraverso chi lo usa. **Non si provano i file generati**: se il generato è sbagliato, è sbagliato il contratto.

## I percorsi end-to-end obbligatori
Uno per riga, in `frontend/apps/web/e2e/tests/`:

1. prodotto **già a database**: si chiede, si vede la valutazione;
2. **ricerca AI che risolve**: `pending` poi `resolved`, con la valutazione mostrata;
3. **ricerca AI che propone 3 candidati** e l'utente ne sceglie uno;
4. l'utente sceglie **«non è tra questi»**;
5. **ricerca senza esito** (`not_found`);
6. **invio di una proposta di modifica** (nasce «da confermare»);
7. **approvazione** dal pannello di amministrazione;
8. **rifiuto** dal pannello di amministrazione;
9. **errore 500** gestito dal middleware;
10. **`401` che chiude la sessione**;
11. **scansione di un codice a barre che risolve**: dal `BarcodeScanner` alla valutazione mostrata;
12. **apertura della scheda di un additivo** da un criterio negativo;
13. **espansione di un criterio**: la barra a fasce compare con valore, unità, etichetta verbale e soglie;
14. **aggiunta e rimozione dai preferiti**, con l'elenco che si aggiorna;
15. **classifica di una categoria**: si apre, è ordinata, si entra in un prodotto;
16. **alternative di un prodotto**: si aprono e portano a un prodotto con voto migliore.

## Playwright, come si scrive un test che non è instabile
- **Sempre headless**, anche in locale (`--headed` solo per guardare mentre si indaga).
- Si parte da uno scenario di finti (skill `nutrevo-mocks`), si aggiungono **in coda** i finti del caso, poi `page.goto`.
- **Niente `waitForTimeout`**, niente attese a tempo: si aspetta uno **stato visibile** (`await expect(locator).toBeVisible()`). Le aspettative di Playwright riprovano da sole. Vale anche per il lookup `pending`: si aspetta il risultato, non il tempo.
- **Selettori per ruolo e nome accessibile**: `getByRole("button", { name: "Valuta" })`, `getByLabel`, `getByText`. **Mai classi CSS**, mai `nth-child`. Con react-aria-components i ruoli ci sono già: se devi ricorrere a `data-testid`, quasi sempre è un difetto di accessibilità del componente, da annotare.
- Un test = un percorso utente, con un nome che dice **cosa l'utente ottiene**.
- Ogni test è indipendente: niente stato condiviso, niente ordine implicito.

## Cosa deve essere verde, per tipo di attività
| Hai toccato | Deve essere verde |
|---|---|
| `contracts/` | `contracts:check`, `typecheck`, poi i chiamanti (backend e api-client) |
| `backend/` | `test:unit -w backend`, `typecheck`, `lint` |
| `frontend/packages/api-client/` | `test:unit`, `typecheck`, `lint` |
| `frontend/packages/business-logic/` | `test:unit`, `typecheck`, `lint` |
| un componente o una schermata | `test:e2e` dei percorsi che la attraversano, `lint` |
| `e2e/mocks/` | i test di unità di `matchUrl` e `installMocks`, poi `test:e2e` |
| `infra/`, `tools/stack` | `tools/stack up` sano e `tools/stack status` che risponde |
| qualsiasi cosa, prima del commit | **`npm run verify`** |

Nx mette in cache `typecheck`, `lint` e `test:unit`: rilanciarli senza cambiamenti costa zero.

## Regole
- Un'attività che lascia un test rosso **non è finita**. Se un test era già rosso prima, scrivilo nel rapporto invece di aggiustarlo di nascosto.
- **Mai disattivare un test** (`.skip`, `.only`, commento) per far passare la suite: si segnala all'Orchestratore. Un `.only` dimenticato fa fallire la CI.
- Un difetto corretto porta con sé **il test che lo avrebbe visto**.
- Un test di unità che verifica che una funzione ne chiami un'altra non prova niente: si prova il **comportamento**.
- I comandi lunghi vanno in background: si legge il riepilogo, non i log interi.
- Le prove di un'attività (esiti dei comandi, conteggi) stanno **nel rapporto**, non in file `REPORT_*` sparsi nel repository.
