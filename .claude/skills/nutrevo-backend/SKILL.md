---
name: nutrevo-backend
description: Usa in Nutrevo quando tocchi file sotto backend/ - rotte Fastify, plugin, repository Mongo, servizi, lookupService, motore di punteggio, fornitore AI, indici, errori problem+json, seed, test con Mongo in memoria. Dice com'è fatto il servizio (Node, TypeScript, Fastify con fastify-type-provider-zod, driver mongodb ufficiale), che ogni rotta dichiara gli schemi presi da @nutrevo/contracts per corpo, parametri, query e risposte, che Mongo si tocca solo dai repository e le collection hanno il prefisso nv_ (nv_products, nv_evaluations, nv_additives, nv_favorites, nv_history, nv_preferences), che _id non esce mai in un contratto, che il voto lo calcola un motore deterministico sui sette criteri mentre l'AI estrae la ricetta e scrive la motivazione, come si calcolano alternative e classifiche, come una proposta di modifica approvata genera una nuova versione della valutazione, come escono gli errori (RFC 9457) e cosa deve essere verde prima di dire fatto.
---

# Nutrevo — backend (`backend/`)

Node + TypeScript + **Fastify** + driver **mongodb** ufficiale. Nessun ORM. Codice e commenti in inglese.

## Com'è fatto
```
src/
  app.ts                          buildApp(): costruisce Fastify e registra tutto; ascolta solo se eseguito direttamente
  plugins/mongo.ts                connessione, creazione degli indici, decorazione `app.db`
  plugins/auth.ts                 verifica della sessione, un solo hook `onRequest` guidato da `config.auth`
  plugins/errorHandler.ts         OGNI errore esce come application/problem+json
  routes/<tag>.ts                 un file per tag OpenAPI: health · auth · products · lookups ·
                                  reviewEdits · admin · rankings · me
  repositories/<x>Repository.ts   l'unico posto che parla con Mongo
  services/lookupService.ts       l'orchestrazione della ricerca: database → AI → esatto/simili/niente
  services/ai/aiProvider.ts       l'interfaccia AiProvider
  services/ai/fakeAiProvider.ts   fornitore deterministico, predefinito senza chiave
  services/ai/httpAiProvider.ts   il fornitore vero, dietro chiave
  domain/evaluationBuilder.ts     cuce scoreRecipe() dei contratti con la motivazione dell'AI
  scripts/seed.ts                 dati di esempio
  test/                           aiuti per i test: Mongo in memoria, costruttori di dati
```

**Una rotta non parla con Mongo.** Rotta → servizio (se c'è logica) → repository → Mongo.

## La superficie HTTP
Tutti i percorsi iniziano con `/api`. Se non è in `contracts/src/registry.ts`, l'endpoint non esiste: prima il contratto.

| Tag | Rotte |
|---|---|
| `health` | `GET /api/health` |
| `auth` | `POST /api/auth/login` · `POST /api/auth/refresh` · `GET /api/auth/me` |
| `products` | `GET /api/products` · `GET /api/products/{productId}` · `GET /api/products/{productId}/evaluation` |
| `lookups` | `POST /api/lookups` · `GET /api/lookups/{lookupId}` · `POST /api/lookups/{lookupId}/select` |
| `reviewEdits` | `POST /api/evaluations/{evaluationId}/edits` · `GET /api/evaluations/{evaluationId}/edits` |
| `admin` | `GET /api/admin/review-edits` · `POST /api/admin/review-edits/{reviewEditId}/approve` · `POST /api/admin/review-edits/{reviewEditId}/reject` |
| `products` | `GET /api/products/{productId}/alternatives` |
| `rankings` | `GET /api/rankings` · `GET /api/rankings/{categoryKey}` |
| `me` | `GET/PUT/DELETE /api/me/favorites[/{productId}]` · `GET/POST/DELETE /api/me/history[/{entryId}]` · `GET/PUT /api/me/preferences` |

Le rotte `me` dichiarano tutte `config: { auth: "user" }`. Codici d'errore nuovi: `payload_too_large`, `ranking_not_found`, `favorite_already_exists`, `history_entry_not_found`.

`POST /api/lookups` risponde un `LookupResult`, **unione discriminata su `status`**: `resolved` (prodotto + valutazione) · `candidates` (**al massimo 3** simili) · `not_found` · `pending` (ricerca AI in corso: il client ripete `GET /api/lookups/{lookupId}`). «Non è tra questi» **non** è un elemento della lista: è una variante del corpo di `POST /api/lookups/{lookupId}/select`.

## Rotte: lo schema è obbligatorio
Fastify con **`fastify-type-provider-zod`**. Ogni rotta dichiara `schema` con gli schemi **presi da `@nutrevo/contracts`** per corpo, parametri, query e **ogni** risposta.

```ts
import { ProblemSchema, ProductParamsSchema, ProductSchema } from "@nutrevo/contracts";

app.get("/api/products/:productId", {
  schema: { params: ProductParamsSchema, response: { 200: ProductSchema, 404: ProblemSchema } },
}, async (request) => productRepository.byId(request.params.productId));
```

- **Una rotta senza schema di risposta è un difetto.** È lo schema che tipizza `request` e che impedisce la deriva dal contratto.
- Il backend **non ridefinisce** le forme: le importa. Nessuna `interface` scritta a mano per dati di rete.
- Una rotta dichiara che cosa chiede al chiamante con `config: { auth: "user" }` o `config: { auth: "admin" }`, e **basta quello**: un solo hook `onRequest` in `plugins/auth.ts` lo applica a tutte. **Mai una guardia in `preHandler`**: Fastify valida lo schema dopo `onRequest` ma prima di `preHandler`, e una guardia messa lì fa rispondere `422` sulla forma del corpo a un anonimo invece di `401` — è successo davvero su 11 rotte su 22. `routes/authOrder.test.ts` enumera le operazioni protette dal documento OpenAPI e pretende `401` da anonimo con corpo e parametri volutamente sbagliati.

## Mongo
- **Istanza MongoDB condivisa** della macchina (`casita-mongodb`), un database per progetto: il nostro è **solo `db_nutrevo`**; **mai** toccare i database degli altri progetti (`db_runecat`, `db_runecat_test`). L'URI porta sempre `directConnection=true&authSource=db_nutrevo` — il replica set annuncia `mongo:27017`, nome che da fuori non si risolve.
- **Collection sempre con prefisso `nv_`**: `nv_products`, `nv_evaluations`, `nv_lookups`, `nv_review_edits`, `nv_users`, `nv_sessions`, `nv_ai_calls`, `nv_additives`, `nv_favorites`, `nv_history`, `nv_preferences`. I nomi stanno in una costante sola (`repositories/collections.ts`), mai scritti a mano in una query.
- **Mongo si tocca solo dai repository.** Una rotta o un servizio che importa `Collection` o `ObjectId` è un difetto.
- **Mai `_id` di Mongo nei contratti.** Il repository converte `_id` ↔ `id` (stringa) ai suoi confini, e quella conversione è **l'unico** punto del backend dove si usa `ObjectId`. Un repository restituisce tipi di dominio, non documenti Mongo.
- L'URI arriva dall'ambiente (`NUTREVO_MONGO_URI`), mai scritto in un file tracciato.

**Indici dichiarati nel codice** (`plugins/mongo.ts`), creati all'avvio, **idempotenti**. Almeno:

| Collection | Indice |
|---|---|
| `nv_products` | unico su `barcode` (**sparso**) · testuale su `brand` + `name` · su `species` |
| `nv_lookups` | TTL sulle ricerche scadute |
| `nv_review_edits` | su `status` + `createdAt` |
| `nv_additives` | **unico** su `code` |
| `nv_favorites` | **unico** su `userId` + `productId` (è lui a produrre `favorite_already_exists`) |
| `nv_history` | su `userId` + `viewedAt` **discendente** |
| `nv_preferences` | unico su `userId` |

## Alternative e classifiche: si ordina, non si giudica
Due letture che **non ricalcolano nessun punteggio**: leggono `overallScore` già persistito sull'`Evaluation`.

- **Alternative** (`GET /api/products/{productId}/alternatives`): stessa categoria **e** stessa specie del prodotto di partenza, voto migliore del suo, ordinate per `overallScore` discendente, il prodotto stesso escluso.
- **Classifiche** (`GET /api/rankings/{categoryKey}`): i prodotti della categoria ordinati per `overallScore` discendente, paginati; `ranking_not_found` se la categoria non esiste. **Nessuna meccanica di invito o di sblocco.**

## Il motore di punteggio non vive qui
Vive in `@nutrevo/contracts`, in `contracts/src/domain/`: `scoring.ts` (pesi, soglie e `scoreRecipe()`), `ingredients.ts` (tassonomia degli ingredienti), `grade.ts` (punteggio → lettera). Il backend lo **chiama**, non lo riscrive.

Il motivo è uno solo e vale la pena ricordarlo: il frontend deve poter **spiegare** un voto senza richiamare il server, e la spiegazione deve combaciare con il voto al centesimo. Due implementazioni non combaciano mai a lungo.

**Sette criteri**: `ingredientQuality`, `proteinSource`, `transparency`, `nutritionalAdequacy`, `carbohydrateLoad`, `additives`, `energyDensity` (kcal per 100 g). Punteggio **0–100**, voto **A–E** con la sua fascia verbale. **L'AI estrae la ricetta e scrive la motivazione, non decide il voto.**

Ogni criterio esce dal motore **già pronto da disegnare**: `direction`, `level`, `measured` con l'unità, `scale` con le fasce e `labelKey`. Il backend non inventa nessuno di questi campi e il client non li ricalcola: vengono tutti da `contracts/src/domain/scoring.ts`. Gli additivi riconosciuti si risolvono in entità di `nv_additives` (`code` univoco), non in stringhe.

- `domain/evaluationBuilder.ts` è tutto ciò che resta qui: prende la ricetta validata, chiama `scoreRecipe()`, vi attacca la motivazione dell'AI e la versione, e consegna un `Evaluation` conforme al contratto.
- **Stessa ricetta ⇒ stesso punteggio**, e c'è un test che lo prova. Niente data, niente caso, niente ordine di `Object.keys`, niente chiamate di rete dentro il calcolo.
- Un peso o una soglia che cambia è un **cambio di contratto**: si cambia nei contratti, si rigenera, si riconsiderano le valutazioni già censite (campo `scoringVersion` sull'`Evaluation`).
- I test del motore sono **test di tabella** e stanno accanto al motore, in `contracts/src/domain/scoring.test.ts`.

## L'AI è un dato, non un ordine
- Si chiama **solo** dal backend, dietro l'interfaccia `AiProvider`. Il frontend non conosce né fornitore né chiave.
- **Ogni risposta del fornitore si valida con uno schema Zod prima di guardarla.** Quello che non passa si scarta e si registra: non si «aggiusta» a mano. Il testo che torna dall'AI non è mai eseguito né interpretato come istruzione, né concatenato in una query.
- **Ogni chiamata si registra in `nv_ai_calls`**: fornitore, modello, costo, durata, esito. **Mai** la chiave, mai un segreto nei log.
- **Senza chiave il progetto funziona**: `NUTREVO_AI_PROVIDER=fake` è il predefinito e `fakeAiProvider` risponde da un piccolo catalogo locale, in modo deterministico. È ciò che usano i test e lo sviluppo; `httpAiProvider` parte solo quando c'è la chiave.

## Le proposte di modifica non toccano la valutazione pubblicata
- `submitReviewEdit` scrive un documento in `nv_review_edits` con `status: "pending"`. La valutazione pubblicata resta quella.
- L'approvazione dell'amministratore crea una **nuova versione** della valutazione; la precedente **resta** (campo `version`, più `supersededBy`/`supersedes`). **Niente cancellazioni**, né di valutazioni né di proposte: un rifiuto è `status: "rejected"`.

## Errori: `problem+json`, RFC 9457
Un solo gestore, `plugins/errorHandler.ts`. Ogni errore esce come `application/problem+json` con `{ type, title, status, code, detail?, traceId }`.

- Si lancia un **`AppError`** (definito accanto al gestore) con uno `code` del **`ProblemCodeSchema`** dei contratti. Niente stringhe d'errore libere, **niente `throw new Error("...")` nelle rotte**.
- `detail` non contiene mai messaggi interni, eccezioni, stack, query o valori di configurazione.
- Le condizioni attese non sono eccezioni: «nessun prodotto» è una lista vuota con `200`, non un `404`.
- Ogni risposta d'errore porta un `traceId` che compare anche nel log: è così che si lega una segnalazione a una riga.

## Test
Vitest con **`mongodb-memory-server`**, **mai** contro il Mongo vero: il database di prova è usa e getta e ogni test ripulisce. Gli aiuti stanno in `src/test/`. `lookupService` si prova con `fakeAiProvider`, mai con quello vero. Dettagli: skill `nutrevo-test`.

## Prima di dire «fatto»
`npm run typecheck` e `npm run lint` verdi, `npm run test:unit -w backend` verde, `GET /api/health` che risponde, e — se hai toccato `contracts/` — `npm run contracts:check` verde.
