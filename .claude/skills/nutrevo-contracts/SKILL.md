---
name: nutrevo-contracts
description: Usa in Nutrevo quando tocchi file sotto contracts/, quando aggiungi o cambi un endpoint, un campo di una richiesta o di una risposta, un codice d'errore, un enum o un tipo che viaggia in rete, e quando rigeneri openapi.json o il client RTK Query. Spiega il flusso contract-first con Zod come sorgente di verità, la superficie HTTP completa di Nutrevo (26 operazioni, con tag, percorsi e operationId), l'unione discriminata LookupResult, la forma di CriterionScore (direction, level, measured, scale a fasce, labelKey) che il client disegna senza ricalcolare nulla, i sette criteri (ingredientQuality, proteinSource, transparency, nutritionalAdequacy, carbohydrateLoad, additives, energyDensity), l'additivo come entità, l'anatomia di uno schema, le regole del registro OpenAPI (operationId stabile, un solo tag, almeno un errore problem+json), le regole pure di contracts/src/domain (punteggio, voto e fascia verbale), cosa non deve mai entrare nei contratti e gli errori tipici.
---

# Nutrevo — contratti (`contracts/`)

Lo schema Zod è **la sorgente di verità**. Da lì nascono il documento OpenAPI, il client RTK Query di web e mobile, la validazione del backend e i tipi TypeScript di tutti. Niente di questo si scrive a mano.

## Il giro completo, in sei passi
1. Scrivi o cambia lo schema Zod in `contracts/src/schemas/<area>.ts`.
2. Registra (o aggiorna) l'operazione in `contracts/src/registry.ts`: percorso, metodo, stati, corpi.
3. `npm run contracts:build` — rigenera `contracts/openapi.json` (**committato**: CI e codegen lo leggono senza eseguire TypeScript).
4. `npm run api:codegen` — rigenera `frontend/packages/api-client/src/generated/`, un file per tag.
5. Adegua backend (rotta e validazione) e frontend (chiamanti degli hook, `enhanced/`).
6. `npm run contracts:check` verde: rigenera e confronta; se il committato è diverso, fallisce.

Né `openapi.json` né `generated/` si aprono per correggerli: si cambia lo schema e si rigenera.

## La superficie HTTP

Tutti i percorsi iniziano con `/api`; sono **26 operazioni**. Il **tag** decide il file generato, l'**operationId** decide il nome dell'hook. Le classifiche non hanno nessuna meccanica di invito o di sblocco: si leggono e basta.

| tag | metodo e percorso | operationId |
|---|---|---|
| `health` | `GET /api/health` | `getHealth` |
| `auth` | `POST /api/auth/login` | `login` |
| `auth` | `POST /api/auth/refresh` | `refreshSession` |
| `auth` | `GET /api/auth/me` | `getCurrentUser` |
| `products` | `GET /api/products` (query `search`, `species`, `page`, `pageSize`) | `listProducts` |
| `products` | `GET /api/products/{productId}` | `getProduct` |
| `products` | `GET /api/products/{productId}/evaluation` | `getProductEvaluation` |
| `lookups` | `POST /api/lookups` (corpo `query?`, `barcode?`, `species?`) | `createLookup` |
| `lookups` | `GET /api/lookups/{lookupId}` | `getLookup` |
| `lookups` | `POST /api/lookups/{lookupId}/select` | `selectLookupCandidate` |
| `reviewEdits` | `POST /api/evaluations/{evaluationId}/edits` | `submitReviewEdit` |
| `reviewEdits` | `GET /api/evaluations/{evaluationId}/edits` | `listEvaluationReviewEdits` |
| `admin` | `GET /api/admin/review-edits` (query `status`, `page`, `pageSize`) | `listReviewEdits` |
| `admin` | `POST /api/admin/review-edits/{reviewEditId}/approve` | `approveReviewEdit` |
| `admin` | `POST /api/admin/review-edits/{reviewEditId}/reject` (corpo `reason`) | `rejectReviewEdit` |
| `products` | `GET /api/products/{productId}/alternatives` | `listProductAlternatives` |
| `rankings` | `GET /api/rankings` | `listRankingCategories` |
| `rankings` | `GET /api/rankings/{categoryKey}` | `getRanking` |
| `me` | `GET /api/me/favorites` | `listFavorites` |
| `me` | `PUT /api/me/favorites/{productId}` | `addFavorite` |
| `me` | `DELETE /api/me/favorites/{productId}` | `removeFavorite` |
| `me` | `GET /api/me/history` | `listHistory` |
| `me` | `POST /api/me/history` | `recordHistoryEntry` |
| `me` | `DELETE /api/me/history/{entryId}` | `deleteHistoryEntry` |
| `me` | `GET /api/me/preferences` | `getDietaryPreferences` |
| `me` | `PUT /api/me/preferences` | `updateDietaryPreferences` |

### `LookupResult`, unione discriminata su `status`
`createLookup` e `selectLookupCandidate` rispondono **lo stesso** `LookupResult`:

```ts
| { status: "resolved";   lookupId: Id; product: Product; evaluation: Evaluation }
| { status: "candidates"; lookupId: Id; candidates: ProductCandidate[] }  // al massimo 3
| { status: "not_found";  lookupId: Id }
| { status: "pending";    lookupId: Id }   // ricerca AI in corso: il client ripete getLookup
```

`selectLookupCandidate` accetta `{ choice: { kind: "candidate", candidateId } } | { choice: { kind: "none" } }`. **«Non è tra questi» non è un elemento di `candidates`**: è la variante `kind: "none"` della richiesta. Modellarlo come quarto candidato è l'errore classico.

## Gli schemi, un file per area
`common.ts` (`IdSchema`, `IsoDateTimeSchema`, `PaginationQuerySchema`, `PaginationMetaSchema`, `HealthSchema`) · `problem.ts` (`ProblemSchema`, `ProblemCodeSchema`, `ValidationProblemSchema`) · `auth.ts` · `product.ts` (`SpeciesSchema`, `ProductFormSchema`, `IngredientSchema`, `RecipeSchema`, `AnalyticalConstituentsSchema`, `ProductSchema`, `ProductCandidateSchema`, `SourceRefSchema`) · `evaluation.ts` (`ScoreCriterionSchema`, `CriterionScoreSchema`, `IngredientFlagSchema`, `EvaluationSchema`, `GradeSchema`) · `lookup.ts` (`LookupSchema`, `LookupStatusSchema`, `LookupResultSchema`, `CreateLookupRequestSchema`, `SelectCandidateRequestSchema`) · `reviewEdit.ts` (`ReviewEditSchema`, `ReviewEditStatusSchema` = `pending | approved | rejected`, `SubmitReviewEditRequestSchema`, `RejectReviewEditRequestSchema`) · `discovery.ts` (alternative e classifiche: `AlternativeSchema`, `RankingCategorySchema`, `RankingEntrySchema`, `RankingSchema`) · `me.ts` (`FavoriteSchema`, `HistoryEntrySchema`, `RecordHistoryEntryRequestSchema`, `DietaryPreferencesSchema`, `UpdateDietaryPreferencesRequestSchema`).

### `CriterionScore`: un criterio si presenta, non si pesa soltanto
La scheda prodotto divide i criteri in **Positivo** e **Negativo** e disegna per ognuno valore, unità, pallino, etichetta e — da espansa — una barra a fasce con l'indicatore e le soglie. Tutto questo sta nel contratto:

```ts
{ criterion: ScoreCriterion; direction: "positive" | "negative";
  level: "good" | "moderate" | "bad"; score: number; weight: number;
  measured: { value: number; unit: string };            // 9 "%" · 819 "kcal/100g"
  scale: { min: number; max: number; openEnded: boolean; bands: Band[] };
  labelKey: string;                                      // chiave stabile, mai testo tradotto
  findings: IngredientFlag[] }
```

**Il client non ricalcola nulla e non ha soglie scritte a mano**: fasce e soglie arrivano da `contracts/src/domain/scoring.ts`, le stesse che il motore usa per decidere `level`.

### L'additivo è un'entità, non una stringa
`Additive` = `{ code, name, category, risk, descriptionKey, sources? }`, con `risk` ∈ `none | limited | moderate | high` e `category` ∈ `flavour | colour | preservative | antioxidant | emulsifier | sweetener | thickener | other`. L'utente ne apre la scheda: `descriptionKey` è una chiave, non una frase.

## Anatomia di uno schema
- Ogni schema ha `.openapi("NomeSchema")`: è il nome in `components/schemas` e decide il tipo generato.
- Il tipo si ricava sempre: `export type Product = z.infer<typeof ProductSchema>`. **Mai una `interface` parallela.**
- Campi `camelCase`. Date: stringhe ISO 8601 (`z.iso.datetime()`), **mai** `Date` in uno schema di rete.
- Identificatori: `IdSchema` da `common.ts`. L'`_id` di Mongo non esce mai: il backend lo mappa su `id`.
- `.optional()` se il campo può mancare, `.nullable()` se può valere `null`: cambiano il tipo generato, scegli.
- Niente `z.any()` né `z.unknown()` in una risposta: se non sai la forma, il contratto non è pronto.
- Unioni discriminate con `z.discriminatedUnion("status", [...])`, così il client restringe con uno `switch`.

## Le regole del registro (`registry.ts`)
```ts
registry.registerPath({
  method: "post", path: "/api/lookups",
  operationId: "createLookup",              // diventa useCreateLookupMutation
  tags: ["lookups"],                        // uno solo: decide il file generato
  request: { body: { content: { "application/json": { schema: CreateLookupRequestSchema } } } },
  responses: {
    200: { description: "...", content: { "application/json": { schema: LookupResultSchema } } },
    422: problem("Richiesta non valida", ValidationProblemSchema),
  },
});
```
1. **`operationId` obbligatorio e stabile**, `camelCase`, verbo + risorsa: è il nome dell'hook, cambiarlo rompe i chiamanti di web e mobile. Si cambia solo con una decisione dell'Orchestratore.
2. **Esattamente un `tag`** per operazione: il codegen raggruppa per tag, due tag significano due file e un hook duplicato.
3. **Almeno una risposta d'errore** con `ProblemSchema` come `application/problem+json` (RFC 9457: `type, title, status, detail?, code, traceId?`). `code` è `snake_case` stabile (`product_not_found`, `invalid_credentials`, `payload_too_large`, `ranking_not_found`, `favorite_already_exists`, `history_entry_not_found`): è quello che guardano middleware e whitelist, non il testo.

## Il dominio condiviso (`contracts/src/domain/`)
Regole **pure**, senza I/O, con i test Vitest accanto: `scoring.ts` (pesi, soglie e fasce dei criteri), `grade.ts` (punteggio → lettera e → fascia verbale). I criteri sono esattamente **sette** — `ingredientQuality`, `proteinSource`, `transparency`, `nutritionalAdequacy`, `carbohydrateLoad`, `additives`, `energyDensity` (kcal per 100 g) — il punteggio complessivo è 0–100, il voto una lettera A–E e la fascia verbale una chiave stabile (`excellent | good | mediocre | poor | bad`) con le sue soglie esportate: l'interfaccia scrive «57/100 Buono», non «57/100 C». Il backend le importa per calcolare, il frontend per spiegare: una sola verità, provabile con un test.

## Cosa non va nei contratti
Segreti e chiavi · **prompt dell'AI** (stanno in `backend/src/ai/`) · nomi di collection, indici, `_id` e qualunque dettaglio di Mongo · messaggi d'errore interni, eccezioni, stack · import di React, Fastify, Mongo o DOM.

## Errori tipici

| Sintomo | Causa | Rimedio |
|---|---|---|
| L'hook non esiste dopo il codegen | `operationId` mancante o rinominato | Rimettilo e rigenera |
| Due file generati per la stessa risorsa | due `tag` sulla stessa operazione | Lasciane uno |
| `contracts:check` rosso | `openapi.json` non rigenerato o non committato | `npm run contracts:build`, poi committa |
| Il tipo generato è `any` | `z.any()`/`z.unknown()` nello schema | Descrivi la forma |
| Il client non restringe l'unione | manca `z.discriminatedUnion` | Discrimina su `status` |
| L'errore non arriva al form | risposta d'errore non dichiarata nel registro | Dichiara il `422` con `ValidationProblemSchema` |

## Prima di dire «fatto»
`npm run contracts:build` e `npm run api:codegen` eseguiti, generati committati insieme alla sorgente · `npm run contracts:check` verde · `npm run typecheck` verde su tutti i progetti (è lì che si vedono i chiamanti rotti) · `npm run test:unit` verde se hai toccato `domain/` · un `code` d'errore nuovo ha la sua riga in `docs/tech/API.md`. Un cambio che rompe un client esistente **non lo decidi tu**: segnalalo nel rapporto.
