# Nutrevo — la superficie HTTP

Il foglio che si guarda quando si aggiunge un errore o un endpoint. È **generato dalla
sorgente di verità**: gli schemi Zod di `contracts/src/schemas/`, il registro di
`contracts/src/registry.ts`, e da lì `contracts/openapi.json`. Se questo documento e
`openapi.json` non dicono la stessa cosa, ha ragione `openapi.json`.

Tutti i percorsi iniziano con `/api`. Gli errori escono **sempre** come
`application/problem+json` (RFC 9457), mai come `application/json`.

## I codici d'errore

`ProblemCodeSchema` è un enum **chiuso**: un codice emesso ma assente dall'elenco fa
fallire la validazione nel frontend proprio quando il server è in difficoltà. Si guarda
il `code`, mai il `title` né il `detail`, che sono testo e cambiano.

«Gestione» dice chi se ne occupa nel frontend: il **middleware** degli errori
(`frontend/packages/api-client/src/middleware/apiError/`) è il comportamento
predefinito; **whitelist** significa che l'errore va sottratto al middleware con una
voce in `…/middleware/apiError/whitelist.ts` — con il suo motivo scritto accanto — e
gestito dal componente. Le voci qui sotto sono quelle previste: le scrive l'ondata di
`api-client`, una per una, con il suo test.

| `code`                    | HTTP | Quando lo emette il backend                                                                                    | Gestione                                                                                        |
| ------------------------- | ---- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `validation_failed`       | 422  | Un corpo, una query o dei parametri non passano lo schema Zod. Porta `issues[]` con `path` in notazione punto. | **whitelist** — il form riversa ogni `issue` sul suo campo con `setError`                       |
| `unauthorized`            | 401  | Manca il token, o non è più accettato                                                                          | middleware — chiude la sessione e riporta all'accesso                                           |
| `session_expired`         | 401  | Il `refreshToken` è speso, sconosciuto o scaduto                                                               | middleware — chiude la sessione                                                                 |
| `invalid_credentials`     | 401  | `login`: email e password non combaciano                                                                       | **whitelist** — il form di accesso lo mostra sotto i campi                                      |
| `forbidden`               | 403  | La sessione è valida ma l'utente non è amministratore                                                          | middleware                                                                                      |
| `email_taken`             | 409  | `register`: l'indirizzo è già di un account. Anche `completeOAuth`, quando il fornitore **non** dichiara verificata un'email che appartiene già a qualcun altro | **whitelist** — il form di registrazione lo mostra sotto il campo dell'email |
| `reset_token_invalid`     | 400  | `resetPassword`: il token è sconosciuto, malformato o **già speso**. Speso e inesistente rispondono uguale, di proposito | **whitelist** — la schermata offre di chiedere un nuovo collegamento |
| `reset_token_expired`     | 410  | `resetPassword`: il token esiste ma è oltre la sua scadenza. Non è un `400` perché all'utente si dice un'altra cosa | **whitelist** — la schermata offre di chiedere un nuovo collegamento |
| `wrong_password`          | 422  | `changePassword`: l'account ha una password e quella data è sbagliata o assente | **whitelist** — il form la mostra sotto il campo della password in vigore |
| `oauth_state_invalid`     | 400  | `completeOAuth`: lo `state` è sconosciuto, già speso, oppure non è quello aperto con quel fornitore e quel redirect | **whitelist** — l'accesso riparte da `startOAuth` |
| `oauth_provider_unavailable` | 502 | `completeOAuth`: il fornitore non si raggiunge, o risponde qualcosa di inutilizzabile | middleware |
| `oauth_provider_not_enabled` | 404 | `startOAuth` o `completeOAuth` per un fornitore di cui questo server non ha le chiavi | middleware — non dovrebbe accadere: `getAuthProviders` elenca solo quelli configurati |
| `not_found`               | 404  | Generico: la risorsa non c'è e non ha un codice suo. Oggi lo usa `removeFavorite`.                             | **whitelist** su `removeFavorite` — togliere un preferito che non c'è è già il risultato voluto |
| `product_not_found`       | 404  | Nessun prodotto con quell'identificatore                                                                       | **whitelist** — la schermata mostra «prodotto non trovato», non un avviso                       |
| `evaluation_not_found`    | 404  | Il prodotto c'è ma non è ancora stato valutato                                                                 | **whitelist** — la schermata mostra «non ancora valutato»                                       |
| `lookup_not_found`        | 404  | Nessuna ricerca con quell'identificatore                                                                       | **whitelist** — l'hook del lookup riparte da capo                                               |
| `lookup_expired`          | 410  | La ricerca è oltre il suo `expiresAt` ed è stata buttata                                                       | **whitelist** — l'hook del lookup riparte da capo                                               |
| `review_edit_not_found`   | 404  | Nessuna proposta con quell'identificatore                                                                      | middleware                                                                                      |
| `review_edit_not_pending` | 409  | La proposta è già stata approvata o rifiutata                                                                  | **whitelist** — la coda si ricarica e dice che ha deciso qualcun altro                          |
| `product_report_not_found` | 404 | Nessuna segnalazione con quell'identificatore | middleware |
| `product_report_not_open` | 409  | La segnalazione è già stata risolta o respinta. Una chiusa non si riapre: cancellerebbe la decisione | **whitelist** — la coda si ricarica e dice che ha deciso qualcun altro |
| `product_report_limit_reached` | 409 | Questa persona ha già una segnalazione aperta su questo prodotto. Il limite è **per obiettivo** (persona, prodotto), come quelli delle password | **whitelist** — il form lo mostra accanto al commento |
| `ranking_not_found`       | 404  | Non esiste una classifica per quella categoria                                                                 | middleware                                                                                      |
| `favorite_already_exists` | 409  | Il prodotto è già fra i preferiti                                                                              | **whitelist** — per l'interruttore dei preferiti è già lo stato voluto                          |
| `history_entry_not_found` | 404  | Nessuna riga di cronologia con quell'identificatore                                                            | **whitelist** — la lista si ricarica, la riga era già sparita                                   |
| `pet_not_found`           | 404  | Nessun animale con quell'identificatore **fra i propri**: quello di un altro legge come uno che non esiste (404, mai 403) | **whitelist** su `deletePet` — l'animale era già sparito; middleware altrove |
| `conflict`                | 409  | Conflitto generico di scrittura che non ha un codice suo                                                       | middleware                                                                                      |
| `duplicate_product`       | 409  | Il censimento trova un prodotto già presente (indice unico su `barcode`)                                       | middleware                                                                                      |
| `rate_limited`            | 429  | Troppi tentativi. Lo emette **nginx** per indirizzo e il backend **per obiettivo**: oggi solo `login`, per email, con `Retry-After`. `requestPasswordReset` ha il suo limite ma non lo fa vedere (resta `202`). | **whitelist** su `login` — il form lo mostra sotto i campi e rispetta `Retry-After`; altrove middleware |
| `payload_too_large`       | 413  | Il corpo supera il limite. Lo emette **nginx**, al bordo, prima che il backend sia raggiunto.                  | middleware                                                                                      |
| `ai_unavailable`          | 503  | Il fornitore AI non si raggiunge                                                                               | middleware                                                                                      |
| `ai_invalid_response`     | 502  | L'AI ha risposto qualcosa che non passa il suo schema Zod: si butta                                            | middleware                                                                                      |
| `backend_unavailable`     | 503  | Il servizio non può servire richieste. Lo emette **nginx** quando il backend non risponde affatto.             | middleware                                                                                      |
| `internal_error`          | 500  | Guasto non previsto. Ogni operazione lo dichiara.                                                              | middleware                                                                                      |

Aggiungere un codice vuol dire: una voce in `PROBLEM_CODES`
(`contracts/src/schemas/problem.ts`), la risposta dichiarata nel registro con il suo
stato, `npm run contracts:build`, e una riga **qui**.

## Gli endpoint

33 operazioni. Il **tag** decide il file generato dal codegen, l'`operationId` decide il
nome dell'hook RTK Query: cambiarne uno rompe i chiamanti di web e di mobile, e non lo
decide un agente.

| Metodo | Percorso                                         | `operationId`               | tag           | Chi può chiamare   |
| ------ | ------------------------------------------------ | --------------------------- | ------------- | ------------------ |
| GET    | `/api/health`                                    | `getHealth`                 | `health`      | pubblico           |
| POST   | `/api/auth/login`                                | `login`                     | `auth`        | pubblico           |
| GET    | `/api/auth/me`                                   | `getCurrentUser`            | `auth`        | autenticato        |
| POST   | `/api/auth/refresh`                              | `refreshSession`            | `auth`        | pubblico           |
| POST   | `/api/auth/register`                             | `register`                  | `auth`        | pubblico           |
| POST   | `/api/auth/password/reset-request`               | `requestPasswordReset`      | `auth`        | pubblico           |
| POST   | `/api/auth/password/reset`                       | `resetPassword`             | `auth`        | pubblico           |
| POST   | `/api/auth/password/change`                      | `changePassword`            | `auth`        | autenticato        |
| GET    | `/api/auth/providers`                            | `getAuthProviders`          | `auth`        | pubblico           |
| GET    | `/api/auth/oauth/{provider}/start`               | `startOAuth`                | `auth`        | pubblico           |
| POST   | `/api/auth/oauth/{provider}/callback`            | `completeOAuth`             | `auth`        | pubblico           |
| GET    | `/api/products`                                  | `listProducts`              | `products`    | pubblico           |
| GET    | `/api/products/{productId}`                      | `getProduct`                | `products`    | pubblico           |
| GET    | `/api/products/{productId}/alternatives`         | `listProductAlternatives`   | `products`    | pubblico           |
| GET    | `/api/products/{productId}/evaluation`           | `getProductEvaluation`      | `products`    | pubblico           |
| POST   | `/api/lookups`                                   | `createLookup`              | `lookups`     | autenticato        |
| GET    | `/api/lookups/{lookupId}`                        | `getLookup`                 | `lookups`     | autenticato        |
| POST   | `/api/lookups/{lookupId}/select`                 | `selectLookupCandidate`     | `lookups`     | autenticato        |
| GET    | `/api/evaluations/{evaluationId}/edits`          | `listEvaluationReviewEdits` | `reviewEdits` | pubblico           |
| POST   | `/api/evaluations/{evaluationId}/edits`          | `submitReviewEdit`          | `reviewEdits` | autenticato        |
| GET    | `/api/admin/review-edits`                        | `listReviewEdits`           | `admin`       | **amministratore** |
| POST   | `/api/admin/review-edits/{reviewEditId}/approve` | `approveReviewEdit`         | `admin`       | **amministratore** |
| POST   | `/api/admin/review-edits/{reviewEditId}/reject`  | `rejectReviewEdit`          | `admin`       | **amministratore** |
| POST   | `/api/products/{productId}/reports`              | `reportProduct`             | `productReports` | autenticato     |
| GET    | `/api/admin/product-reports`                     | `listProductReports`        | `admin`       | **amministratore** |
| POST   | `/api/admin/product-reports/{reportId}/status`   | `setProductReportStatus`    | `admin`       | **amministratore** |
| POST   | `/api/admin/products/{productId}/retire`         | `retireProduct`             | `admin`       | **amministratore** |
| PATCH  | `/api/admin/products/{productId}`                | `updateProduct`             | `admin`       | **amministratore** |
| GET    | `/api/rankings`                                  | `listRankingCategories`     | `rankings`    | pubblico           |
| GET    | `/api/rankings/{categoryKey}`                    | `getRanking`                | `rankings`    | pubblico           |
| GET    | `/api/me/favorites`                              | `listFavorites`             | `me`          | autenticato        |
| DELETE | `/api/me/favorites/{productId}`                  | `removeFavorite`            | `me`          | autenticato        |
| PUT    | `/api/me/favorites/{productId}`                  | `addFavorite`               | `me`          | autenticato        |
| GET    | `/api/me/history`                                | `listHistory`               | `me`          | autenticato        |
| POST   | `/api/me/history`                                | `recordHistoryEntry`        | `me`          | autenticato        |
| DELETE | `/api/me/history/{entryId}`                      | `deleteHistoryEntry`        | `me`          | autenticato        |
| GET    | `/api/me/preferences`                            | `getDietaryPreferences`     | `me`          | autenticato        |
| PUT    | `/api/me/preferences`                            | `updateDietaryPreferences`  | `me`          | autenticato        |
| GET    | `/api/pets`                                      | `listPets`                  | `pets`        | autenticato        |
| POST   | `/api/pets`                                      | `createPet`                 | `pets`        | autenticato        |
| GET    | `/api/pets/{petId}`                              | `getPet`                    | `pets`        | autenticato        |
| PUT    | `/api/pets/{petId}`                              | `updatePet`                 | `pets`        | autenticato        |
| DELETE | `/api/pets/{petId}`                              | `deletePet`                 | `pets`        | autenticato        |

**Chi può chiamare cosa**, e perché:

- **Pubblico** — il catalogo e le classifiche si leggono senza account: `getHealth`,
  `login`, `refreshSession`, `register`, `requestPasswordReset`, `resetPassword`,
  `getAuthProviders`, `startOAuth`, `completeOAuth`, `listProducts`, `getProduct`, `getProductEvaluation`,
  `listProductAlternatives`, `listRankingCategories`, `getRanking`,
  `listEvaluationReviewEdits`. Una scheda prodotto è fatta per essere indicizzata,
  condivisa con un collegamento e mostrata a chi non si è ancora registrato: chiuderla
  non protegge niente che non sia già pubblico sul web.
- **Autenticato** (`bearerAuth`) — ciò che **costa**, ciò che **scrive** e ciò che è
  **personale**: `createLookup`, `getLookup`, `selectLookupCandidate`,
  `submitReviewEdit`, `getCurrentUser`, `changePassword` e tutte le `me/*`. Il lookup è l'unica operazione
  con un costo marginale per chiamata, perché interroga l'AI: sta dietro un'identità
  anche per poterle mettere, più avanti, un limite per utente.
- **Amministratore** — `listReviewEdits`, `approveReviewEdit`, `rejectReviewEdit`:
  `bearerAuth` e in più il ruolo `admin`, altrimenti `403 forbidden`.

Due regole che il registro impone e che `registry.test.ts` verifica a ogni esecuzione:
**ogni operazione sotto il tag `me` e ogni operazione che scrive dichiara `bearerAuth`**
(le sole eccezioni nominate sono `login` e `refreshSession`, che esistono per ottenere
un token), e **nessuna operazione aperta dichiara il codice `unauthorized`**, che
significa «non hai mandato un token» e su un endpoint aperto non vorrebbe dire nulla.

Due dettagli che non sono scorciatoie:

- `getLookup` risponde **`404`, mai `403`**, per un lookup che appartiene a un altro
  utente: l'esistenza della ricerca di qualcun altro non si rivela.
- `listEvaluationReviewEdits` è pubblico ma serve **solo le proposte già decise**, con il
  loro esito (`DecidedReviewEdit`, `status` fra `approved` e `rejected`). Una proposta
  `pending` appartiene a chi l'ha scritta finché un amministratore non decide, e non
  compare mai lì: lo dice lo schema, non una convenzione. La coda di amministrazione
  legge invece `ReviewEdit`, che le pending ce le ha.

## Il giro dell'autenticazione

Sette operazioni oltre a `login`, `refreshSession` e `getCurrentUser`, e sei decisioni
che il backend prende e che vale la pena conoscere prima di scrivere l'interfaccia.

- **`requestPasswordReset` risponde `202` sempre**, che l'indirizzo esista o no, e impiega
  all'incirca lo stesso tempo nei due casi (l'hash si paga comunque). Una risposta diversa —
  o molto più rapida — direbbe a un estraneo chi ha un account qui. L'interfaccia mostra
  «se quell'indirizzo è noto, l'email è in viaggio» e non prova a dire di più.
- **Il token di reset non esiste in chiaro da nessuna parte.** Viaggia in due metà:
  la prima trova la riga, la seconda è salvata come `scrypt` e confrontata a tempo costante.
  Chi legge un backup di `nv_password_resets` non entra nell'account di nessuno.
- **Un reset è monouso.** Speso, è speso: un secondo tentativo risponde `reset_token_invalid`,
  lo stesso codice di un token inventato. Un reset riuscito spegne anche gli altri collegamenti
  chiesti in precedenza.
- **Cambiare o reimpostare la password chiude le altre sessioni.** Il cambio lascia viva solo
  quella in corso; la reimpostazione le chiude tutte e ne apre una nuova. Chi cambia la password
  lo sta spesso facendo perché teme che qualcun altro sia dentro.
- **`currentPassword` è obbligatoria quando l'account una password ce l'ha**, anche se il
  contratto la dichiara facoltativa: è facoltativa solo per chi è entrato con un fornitore e
  non ne ha una da dimostrare. Sbagliata o assente ⇒ `wrong_password`.
- **Lo `state` di OAuth è monouso** ed è legato al fornitore e al `redirectUri` con cui è stato
  aperto: viene speso con la stessa operazione che lo legge, prima che il codice sia scambiato.

**I limiti sui tentativi sono per obiettivo, non per chiamante.** nginx limita per indirizzo,
e quello è un altro mestiere: non ferma mille macchine che provano mille password su un solo
account, né chi usa la richiesta di reimpostazione per inondare la casella di posta di un
estraneo. Il backend conta quindi sulla cosa attaccata, in Mongo (`nv_rate_limits`, con TTL):
`login` per email (10 ogni 15 minuti), `requestPasswordReset` per email (5 ogni ora),
`resetPassword` per token (10 ogni ora). **Un tentativo riuscito azzera il contatore.** Quando
scatta, `login` risponde `429 rate_limited` con `Retry-After`.

Due conseguenze da conoscere:

- **`requestPasswordReset` non risponde mai `429`**, e resta `202` anche sotto limite. Se il
  limite arrivasse allo stato della risposta, basterebbe chiedere sei volte un indirizzo per
  sapere se è registrato: avremmo riaperto la fuga che il `202` uniforme esiste per chiudere.
  Il contatore si tiene su ogni indirizzo chiesto, esista o no, e quello che il limite ferma è
  il **collegamento**, non la risposta.
- **`resetPassword` sotto limite risponde `400 reset_token_invalid`**, non `429`: il contratto
  non dichiara un `429` su quella rotta e inventarlo sarebbe un cambio di contratto di
  soppiatto. Un token che qualcuno sta martellando viene trattato come inutilizzabile, e
  all'utente si dice l'unica cosa su cui può agire: chiedere un nuovo collegamento.

**Il collegamento di reimpostazione, oggi, non lo recapita nessuno.** Non c'è un servizio di
posta: `NUTREVO_PASSWORD_RESET_DELIVERY=none` (predefinito) scarta il messaggio,
`console` lo stampa sul terminale del backend — deroga deliberata e solo per lo sviluppo
locale, con l'avvio che **fallisce** se la si lascia accesa con `NODE_ENV=production`.

**Il legame fra identità e account.** `completeOAuth` incontra tre casi: nessun utente con
quell'email ⇒ si crea l'account (senza password) e lo si collega; utente già collegato a
quell'identità ⇒ entra; utente esistente **non** collegato ⇒ **si collega e si entra**, ma
solo se il fornitore dichiara l'email **verificata**, altrimenti `409 email_taken`. È una
fiducia dichiarata e limitata: senza quel limite, chiunque sappia aprire un account presso un
fornitore con l'indirizzo di un altro entrerebbe nel suo account Nutrevo.

**Senza chiavi funziona tutto lo stesso.** `NUTREVO_OAUTH_PROVIDER=fake` (il predefinito) monta
l'intero giro con una pagina di autorizzazione servita dal backend stesso, un codice fabbricato
e un'identità stabile: nessuna rete, nessuna spesa, lo stesso percorso. `getAuthProviders`
elenca **solo i fornitori davvero configurati** — vuoto è una risposta normale, e l'interfaccia
non disegna bottoni che non possono funzionare.

## Gli stati di un lookup

`createLookup` e `selectLookupCandidate` rispondono **lo stesso** `LookupResult`, unione
discriminata su `status`, così il client restringe con uno `switch`.

```
          POST /api/lookups
                 │
                 ▼
            ┌─────────┐   l'AI sta cercando: il client ripete getLookup
            │ pending │◄──┐ con attesa crescente, e si ferma da solo
            └────┬────┘   │
                 │────────┘
     ┌───────────┼───────────────┬───────────────────┐
     ▼           ▼               ▼                   ▼
┌──────────┐ ┌────────────┐ ┌───────────┐     ┌──────────┐
│ resolved │ │ candidates │ │ not_found │     │  failed  │
└──────────┘ └─────┬──────┘ └───────────┘     └──────────┘
  product +        │  fino a 3, mai di più      con failureReason:
  evaluation       │                            ai_unavailable,
                   │                            ai_invalid_response,
                   │                            extraction_failed, timeout
                   │ POST /api/lookups/{id}/select
                   │   { choice: { kind: "candidate", candidateId } } ──► resolved
                   └── { choice: { kind: "none" } } ─────────────────────► not_found
```

Due cose che non si sbagliano due volte:

- **«Non è tra questi» non è un quarto candidato.** È la variante `kind: "none"` della
  richiesta di scelta. Modellarlo come elemento di `candidates` è l'errore classico.
- **`failed` non è `not_found`, e sono due messaggi diversi all'utente.** `LookupResult` ha
  cinque varianti: `pending`, `resolved`, `candidates`, `not_found` e **`failed`**, quest'ultima
  con il suo `failureReason` (`ai_unavailable`, `ai_invalid_response`, `extraction_failed`,
  `timeout`). `not_found` significa una cosa sola: **l'AI ha cercato e non ha trovato nulla**.
  `failed` significa che la ricerca non è andata in porto. Farli collassare dice a chi cerca
  «questo prodotto non esiste» quando il fornitore AI è semplicemente irraggiungibile: è falso,
  scoraggia dal riprovare e fa sembrare vuoto un catalogo che non lo è.
- **`getLookup` non risponde `502`/`503` per un lookup fallito.** La lettura **riesce**: è il
  lookup ad essere fallito, e lo dice nel corpo. Un errore HTTP direbbe un'altra cosa e
  interromperebbe la ripetizione del client.

Finché il lookup è `pending` il client ripete la lettura con attesa crescente: è l'unico
punto del progetto in cui si interroga ripetutamente il server.

## Come si legge un criterio

Un `CriterionScore` porta tutto ciò che la scheda disegna, e **il client non ricalcola
niente**: `direction` dice se va sotto Positivo o Negativo, `level` è il colore del
pallino, `measured` è il valore letto con la sua unità, `scale` è la barra a fasce con le
soglie, `labelKey` è la chiave dell'etichetta verbale. Soglie e fasce nascono una volta
sola in `contracts/src/domain/scoring.ts`: sono le stesse che il motore usa per decidere
`level`. Una soglia scritta a mano in un componente è un difetto.

`labelKey`, `findings`, `descriptionKey` di un additivo e `reasonKey` di un'alternativa
sono **chiavi stabili**, mai testo tradotto: la frase la mette l'interfaccia.
