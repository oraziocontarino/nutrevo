---
name: nutrevo-business-logic
description: Usa in Nutrevo quando tocchi file sotto frontend/packages/business-logic/ o quando una schermata web e la sua gemella mobile farebbero la stessa cosa. Dice che il pacchetto espone solo hook e funzioni pure, montati identici da web e mobile, senza JSX, senza react-dom, senza react-native e senza design-system. Descrive useProductLookup con la ripetizione a intervalli crescenti e l'unione discriminata LookupState, useLookupCandidateSelection con chooseCandidate e chooseNone, useProductSearch, useProductEvaluation, useScoreExplanation puro sui sette criteri che legge direction, level, measured e scale dal contratto senza ricalcolarli, useProductAlternatives, useRankings, useFavorites, useHistory, useDietaryPreferences, useBarcodeScan, useReviewEditForm con zodResolver e gli errori 422 riversati con setError, useAdminReviewEditQueue, useSession, useLogin e useApiErrorListener. Elenca anche i divieti, dalle chiamate HTTP dirette al try/catch attorno a unwrap, allo stato del server tenuto in useState.
---

# Nutrevo — logica applicativa condivisa

## La regola, in tre righe
1. **Se una schermata web e la sua gemella mobile farebbero la stessa cosa, quella cosa è un hook qui.** Nel componente resta il montaggio: leggere lo stato dell'hook e disegnarlo.
2. **Solo hook e funzioni pure.** Niente JSX, niente `react-dom`, niente `react-native`, niente `@nutrevo/design-system` (sono lint). Si dipende da `@nutrevo/api-client` e `@nutrevo/contracts`, e basta.
3. **Un hook restituisce stato tipizzato e azioni**, mai JSX e mai stringhe già tradotte per l'utente. Il testo lo mette la app.

## Le cartelle

```
src/lookup/       useProductLookup.ts · useLookupCandidateSelection.ts · lookupState.ts
src/products/     useProductSearch.ts
src/evaluations/  useProductEvaluation.ts · useScoreExplanation.ts
src/discovery/    useProductAlternatives.ts · useRankings.ts · useRanking.ts
src/me/           useFavorites.ts · useHistory.ts · useDietaryPreferences.ts · src/scan/ useBarcodeScan.ts
src/reviewEdits/  useReviewEditForm.ts
src/admin/        useAdminReviewEditQueue.ts · useReviewEditDecisionForm.ts · reviewEditComparison.ts
                  useAdminProductReportQueue.ts · useProductReportDecisionForm.ts
src/session/      useSession.ts · useLogin.ts · useLogout.ts
src/forms/        aiuti comuni ai form (riversamento degli errori 422, risolutori)
```

**Hook di dominio e hook di form convivono, e non sono la stessa cosa.** `useProductLookup` orchestra la ricerca (invio, ripetizione, stati); `useProductLookupForm` è il form che la innesca e **chiama** il primo. Stessa coppia per `useLogin` / `useLoginForm`. Il nome che finisce in `Form` espone sempre `control`, `handleSubmit`, `formState`, `onSubmit`; quello senza non sa cosa sia un campo. Chi ne fonde due in uno si ritrova la validazione dentro la logica di rete.

```
src/errors/       useApiErrorListener.ts
src/index.ts      solo riesportazioni, mai logica
```

Un hook per file, `camelCase.ts`. Accanto a ciascuno il suo `*.test.ts`.

## `useProductLookup()` — il cuore
```ts
const { state, submit, reset } = useProductLookup();
submit({ query?: string; barcode?: string; species?: Species }): void;
```
`submit` chiama `createLookup`. Se la risposta è `pending`, l'hook **ripete `getLookup`** con attesa crescente — 1s, 2s, 4s, poi 8s fino al limite — finché lo stato non diventa `resolved`, `candidates` o `not_found`, **poi si ferma**. Esaurite le ripetizioni senza esito, va in `failed` con motivo `timeout`.

```ts
export type LookupState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "pending"; lookupId: string; attempt: number }
  | { status: "resolved"; lookupId: string; productId: string }
  | { status: "candidates"; lookupId: string; candidates: LookupCandidate[] }
  | { status: "notFound"; lookupId: string }
  | { status: "failed"; lookupId?: string; reason: "timeout" | "api"; error?: AppApiError };
```

- La ripetizione **si ferma allo smontaggio** (il temporizzatore si annulla in `useEffect`) e **non riparte da sola**: solo `submit` o `reset` la rimettono in moto.
- I tre esiti sono quelli del dominio, non inventati qui: vengono dallo `status` di `LookupResult` dei contratti.

## `useLookupCandidateSelection(lookupId)`
```ts
const { state, chooseCandidate, chooseNone } = useLookupCandidateSelection(lookupId);
```
Entrambe le azioni passano da `selectLookupCandidate` e riportano lo **stesso** `LookupState`: scegliere un candidato può riaprire un `pending`, e l'interfaccia lo sa già leggere.

**«Non è tra questi» non è un candidato**: è una variante della richiesta (`chooseNone()`), non un quarto elemento dell'elenco. Modellarlo come candidato è l'errore classico, e si vede subito perché costringe a inventargli un `id`.

## Gli altri hook
| Hook | Firma e stato esposto |
|---|---|
| `useProductSearch(query, options)` | `listProducts` con **ritardo di battitura** (`debounceMs`, 300 per difetto) e **salto della chiamata a query vuota**. Dà `{ results, isLoading, isFetching, isEmpty, error }` |
| `useProductEvaluation(productId)` | `{ evaluation, explanation, isLoading, error }`; `explanation` è `useScoreExplanation(evaluation)` |
| `useScoreExplanation(evaluation)` | **Pura, nessuna rete.** Vedi sotto |
| `useReviewEditForm(evaluationId)` | `{ control, handleSubmit, formState, onSubmit, isSubmitting }`; react-hook-form + `zodResolver` con lo schema dei contratti (skill `nutrevo-forms`) |
| `useAdminReviewEditQueue()` | `{ items, meta, approve(id), pendingIds, isLoading, isFetching, error }` sulle proposte `pending`, con invalidazione dei tag. **Il rifiuto non è qui**: chiede una motivazione, quindi è un form |
| `useReviewEditDecisionForm(id)` | Il rifiuto: `{ control, handleSubmit, formState, onSubmit, reset, isSubmitting }` con `RejectReviewEditRequestSchema` e il `422` riversato con `setError`. Sta a `useAdminReviewEditQueue` come `useProductReportDecisionForm` sta a `useAdminProductReportQueue` |
| `reviewEditComparison(reviewEdit, evaluation)` | **Pura, nessuna rete.** Le differenze fra la valutazione attuale e quella proposta, in chiavi e numeri (`field`, `criterion`, `code`, `hasChanged`), **mai frasi**: web e telefono le disegnano in due forme e leggono lo stesso risultato |
| `useSession()` | `{ user, isAuthenticated, isLoading }` dalla slice `auth` di `@nutrevo/api-client` |
| `useLogin()` · `useLogout()` | `{ login(credentials), isPending, error }` · `{ logout(), isPending }` |
| `useApiErrorListener(handler)` | Si iscrive al bus `onApiError` del middleware |
| `useProductAlternatives(productId)` | `{ alternatives, isLoading, error }` — l'elenco arriva già ordinato dal server, qui non si riordina |
| `useRankings()` · `useRanking(categoryKey)` | Le categorie e la classifica di una categoria, paginata. Nessuna meccanica di invito o di sblocco |
| `useFavorites()` | `{ favorites, isFavorite(productId), add(productId), remove(productId), pendingIds }`, con invalidazione dei tag |
| `useHistory()` | `{ entries, record(productId), remove(entryId), isLoading }`; la cronologia è dati dell'utente, non stato di interfaccia |
| `useDietaryPreferences()` | `{ preferences, update(next), isSaving }`; filtra e ordina, **non** tocca il punteggio |
| `useBarcodeScan()` | `{ state, onDetected(barcode), reset }`: riceve il codice dal `BarcodeScanner` della piattaforma e innesca `useProductLookup`. L'hook non conosce fotocamera né DOM |

### `useScoreExplanation(evaluation)`
Traduce i **sette criteri** — `ingredientQuality`, `proteinSource`, `transparency`, `nutritionalAdequacy`, `carbohydrateLoad`, `additives`, `energyDensity` — in righe pronte da disegnare. `direction`, `level`, `measured` e `scale` **si leggono dal `CriterionScore` del contratto**: qui non si ricalcolano e non si scrivono soglie. L'hook raggruppa (Positivo / Negativo), ordina per peso e ricava i `topDrivers`; pesi e fasce restano quelli di `contracts/src/domain/scoring.ts`.

```ts
type ExplanationRow = {                    // tutto letto dal CriterionScore, niente ricalcolo
  criterion: CriterionKey; score: number; weight: number; weighted: number; labelKey: string;
  direction: "positive" | "negative"; level: "good" | "moderate" | "bad";
  measured: { value: number; unit: string };
  scale: { min: number; max: number; openEnded: boolean; bands: Band[] } };
type ScoreExplanation = { positive: ExplanationRow[]; negative: ExplanationRow[];
  total: number; grade: Grade; bandKey: ScoreBandKey; topDrivers: CriterionKey[] };
```
Chiavi, numeri e fasce: **nessuna stringa tradotta** (`labelKey` e `bandKey` sono chiavi). Il voto si spiega senza richiamare il server.

### `useReviewEditForm(evaluationId)`
`onSubmit` è già cucito su `submitReviewEdit`. Gli errori **`422`** del server si riversano nel form con `setError` sul campo che il corpo `problem+json` indica (l'aiuto sta in `src/forms/`), così l'errore compare sotto il campo giusto invece che in un avviso generico. La voce corrispondente **deve** stare nella whitelist del middleware, con il suo motivo.

### `useApiErrorListener(handler)`
È **l'unico ponte fra il middleware e la presentazione**: il middleware non conosce né DOM né React Native, quindi ogni app registra il proprio modo di mostrare l'avviso (toast sul web, `Snackbar` o `Alert` sul mobile). L'hook tiene `handler` in un `ref` — così un nuovo rendering non rifà l'iscrizione — e si disiscrive allo smontaggio.

## Regole
- **Nessuna chiamata HTTP diretta**: solo gli hook di `@nutrevo/api-client/enhanced`. Niente `fetch`, niente `queryFn` scritti qui.
- **Un corpo di richiesta non si asserisce, si valida.** Il tipo generato dal codegen e `z.infer` dello
  schema divergono su come si scrive un campo annidato opzionale, e `exactOptionalPropertyTypes` li
  distingue: la tentazione è un `as` sul corpo. Non farlo. Si usa **`parseRequestBody(schema, values)`**
  di `@nutrevo/api-client`, che valida a tempo d'esecuzione — è il `parse` a rendere onesta la conversione.
  Nessun lint lo impone: se scrivi `as` su un corpo di mutazione, lo trova solo chi rivede.
- **Niente `try/catch` attorno a `unwrap()` per mostrare un avviso di rete**: se ne occupa il middleware. `unwrap()` si usa solo quando serve l'esito per **decidere il passo successivo** (scegliere un candidato e poi navigare), e quell'errore **deve** essere in whitelist con il suo motivo.
- **I dati del server restano nella cache di RTK Query.** Copiarli in `useState` o in una slice crea due verità che divergono.
- Un hook non importa un componente, né da `design-system` né da una app.
- Quello che servirebbe anche al backend non è un hook: è `contracts/src/domain/`.

## Test
Ogni hook ha il suo test Vitest, con lo **store vero** (`createNutrevoStore` di `@nutrevo/api-client`) e le risposte finte (dettagli nella skill `nutrevo-test`). In particolare: `useProductLookup` ha un test della **ripetizione** `pending` → `candidates` con i **tempi finti** (`vi.useFakeTimers()`), che verifica le attese 1s/2s/4s e l'arresto allo smontaggio; `useScoreExplanation` si prova senza store, è pura, e il suo test verifica che `level` e `scale` siano quelli del contratto; `useReviewEditForm` ha il test del `422` che finisce sotto il campo giusto.

## Errori tipici
| Sintomo | Causa quasi sempre |
|---|---|
| Le chiamate continuano dopo aver lasciato la schermata | la ripetizione non si annulla allo smontaggio |
| Due elenchi che non coincidono | risposta del server copiata in `useState` invece di letta dalla cache |
| Il lint blocca l'import | l'hook sta tirando dentro un componente o `react-native` |
| Serve un `id` finto per «non è tra questi» | modellato come quarto candidato invece che come `chooseNone()` |
| La spiegazione del voto non combacia col punteggio del backend | pesi, soglie o `level` ricalcolati a mano invece di letti dal `CriterionScore` e da `contracts/src/domain/scoring.ts` |
| Un errore di rete appare due volte | `try/catch` nel componente **e** middleware: toglilo dal componente |

## Prima di dire «fatto»
- `npm run typecheck` e `npm run lint` verdi; `npm run test:unit` verde sul pacchetto;
- nessun import di `react-dom`, `react-native`, `@nutrevo/design-system`;
- ogni `unwrap()` ha la sua voce di whitelist con il motivo scritto;
- nessuna stringa destinata all'utente restituita da un hook.
