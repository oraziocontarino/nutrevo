---
name: nutrevo-mocks
description: Usa in Nutrevo quando scrivi o modifichi un finto di API per i test end-to-end (frontend/apps/web/e2e/mocks/), quando un test ha bisogno di una risposta diversa, di un errore problem+json, di un ritardo, di un corpo costruito al volo o di una risposta che cambia fra la prima e la seconda chiamata (lookup pending poi candidates). Descrive il tipo MockType con status e buildResponseBody asincroni, come si risolve un finto (metodo, matchUrl, priorità, ultimo registrato), come si scrive matchUrl (esatto, :segmento, jolly di coda), i costruttori di dati (compresi anAdditive, aCriterionScore, aRankingEntry, anAlternative, aHistoryEntry) e gli scenari già pronti, la regola che un CriterionScore finto deve portare una scale coerente con measured, la convenzione delle priorità 0/10/100, la regola che il corpo deve rispettare gli schemi di @nutrevo/contracts, e gli errori tipici (finto che non prende, priorità sbagliata, corpo fuori contratto, middleware che non reagisce).
---

# Nutrevo — sistema di finti

Scritto in casa, piccolo apposta. Vive in `frontend/apps/web/e2e/mocks/`, si installa su una pagina Playwright e intercetta le chiamate di rete prima che escano. **Nessun test parla con un backend vero.**

## Il tipo
Fissato dall'utente: **non si cambia**.

```ts
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type MockType<T> = {
  priority?: number;                      // default 0; vince il più alto
  method?: HttpMethod;                    // assente = qualunque metodo
  matchUrl: string;                       // obbligatorio
  status?: () => Promise<number>;         // default 200
  delay?: number;                         // millisecondi, default 0
  headers?: Record<string, string>;       // uniti ai predefiniti
  buildResponseBody: () => Promise<T>;    // obbligatorio
};
```

`status` e `buildResponseBody` sono **funzioni asincrone chiamate a ogni richiesta**: è così che un finto cambia risposta fra la prima e la seconda chiamata (contatore nella chiusura) o fallisce una volta sola. Serve in particolare per il **lookup**: prima chiamata `pending`, seconda `candidates`.

## Come si risolve una richiesta
1. Si tengono i finti il cui `method` combacia (o che non lo dichiarano) **e** il cui `matchUrl` combacia.
2. Si ordina per `priority` **decrescente**; a parità vince quello **registrato per ultimo** (così uno scenario fa da base e il test la copre).
3. Il primo vince. Se nessuno combacia, la richiesta **fallisce il test** con un messaggio che dice metodo e URL: una chiamata non prevista è un difetto, non un caso da lasciar passare.
4. Si aspetta `delay`, si chiama `status()` e `buildResponseBody()`, si risponde con `content-type: application/json` (o `application/problem+json` se lo stato è **≥ 400**) più gli `headers` dichiarati.

### `matchUrl`
Si confronta con **percorso + query**. Supporta:
- corrispondenza esatta: `/api/products`
- segmento variabile: `/api/products/:productId`
- jolly di coda: `/api/lookups/*`

Si scrive sempre **a partire da `/api`**, come l'URL vero.

## Com'è fatta la cartella
```
e2e/mocks/
  types.ts          MockType e HttpMethod
  matchUrl.ts       la corrispondenza + il suo test di unità
  installMocks.ts   registrazione, risoluzione, risposta + il suo test di unità
  factories/        costruttori di dati: aProduct · anEvaluation · aLookupResult · aReviewEdit · aUser ·
                    aCriterionScore · anAdditive · aRankingEntry · anAlternative · aHistoryEntry
  scenarios/        baseScenario · loggedOutScenario · adminScenario · aiPendingScenario · serverDownScenario
  index.ts          riesportazioni, mai logica
```

`matchUrl.ts` e `installMocks.ts` **hanno test di unità propri**: sono infrastruttura, e un difetto lì fa mentire ogni test end-to-end.

## Come si usa in un test
```ts
test("la ricerca AI propone tre candidati", async ({ page }) => {
  await installMocks(page, [
    ...baseScenario,                 // sessione valida, utente, elenchi vuoti
    createLookupMock(),              // 1ª chiamata: pending · 2ª: candidates (contatore nella chiusura)
  ]);
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Prodotti simili" })).toBeVisible();
});
```

Un test parte da uno scenario e aggiunge **in coda** i pochi finti che gli servono, così vincono a parità di priorità.

## Regole
- **Il corpo deve rispettare il contratto.** I costruttori producono valori conformi agli schemi di `@nutrevo/contracts` (sovrascritture parziali, validi per difetto) e `installMocks` li valida con lo schema della risposta quando lo scenario lo dichiara. Un finto che risponde una forma che il backend non produrrebbe mai è un test che mente.
- **Un errore si prova con lo schema `Problem` vero** (`status`, `code`): è quello che leggono il middleware degli errori e la sua whitelist. Un corpo d'errore qualunque non fa scattare niente.
- **Niente `priority` sparsi a caso.** Convenzione: `0` per i finti di base di uno scenario, `10` per quelli del singolo test, `100` solo per coprire tutto il resto (per esempio «qualunque cosa → 500» in `serverDownScenario`).
- **Un finto per comportamento.** Un `if` sul corpo della richiesta dentro un finto quasi sempre vuol dire due finti con `matchUrl` o priorità diverse. L'eccezione prevista è il contatore di chiamata del lookup, che è un cambio di stato nel tempo, non una decisione sul corpo.
- **Niente attese a tempo nei test** per far scattare un `delay`: si aspetta uno stato visibile. `delay` serve a provare il caricamento, non a sincronizzare.
- **`aLookupResult` rispetta l'unione discriminata** su `status` (`resolved`, `candidates`, `not_found`, `pending`) e **non supera i 3 candidati**. «Non è tra questi» non è un elemento della lista: è una variante del corpo di `POST /api/lookups/{lookupId}/select`, quindi un finto su quella rotta.
- **Un `CriterionScore` finto porta una `scale` coerente con `measured`**: il valore cade dentro `[min, max]` (o oltre `max` solo se `openEnded`), le fasce coprono l'intervallo senza buchi e il `level` è quello della fascia in cui cade il valore. Altrimenti il test disegna una barra che nella realtà non esisterebbe, e passa.
- **`anAdditive` usa un `code` reale e univoco** (`risk` e `category` dagli enum dei contratti): la scheda dell'additivo si apre per codice.
- **Nessun finto fuori da `e2e/`**: il codice di produzione non sa che i finti esistono. Niente MSW, niente interruttori «modo finto» nell'app.

## Errori tipici
| Sintomo | Causa quasi sempre |
|---|---|
| «no mock matched GET /api/products?species=dog» | `matchUrl` scritto senza query: usa `/api/products*` o la corrispondenza per percorso |
| Il finto del test non prende, prende quello dello scenario | registrato prima invece che in coda, o priorità uguale e ordine sbagliato |
| Il lookup resta in caricamento per sempre | `buildResponseBody` costruito una volta sola fuori dalla chiusura: torna `pending` a ogni chiamata |
| Il test passa ma la schermata vera si rompe | corpo fuori contratto: fallo passare dallo schema di `@nutrevo/contracts` |
| Il middleware degli errori non reagisce | il finto risponde un corpo qualunque invece di `problem+json` con il `code` |
| La barra a fasce è disegnata male solo nei test | `scale` finta incoerente con `measured`: l'indicatore cade fuori dalle fasce |
| Il `401` non chiude la sessione | manca lo `status` `401` sul finto giusto, o la rotta è coperta da un finto a priorità `100` |
