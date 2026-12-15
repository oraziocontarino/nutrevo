---
name: nutrevo-api-client
description: Usa in Nutrevo quando tocchi file sotto frontend/packages/api-client/ o quando una schermata web o mobile deve leggere o scrivere dati dal server. Dice che ogni chiamata HTTP passa da RTK Query, che gli endpoint si generano solo con rtk-query codegen-openapi da contracts/openapi.json e si arricchiscono con enhanceEndpoints, come si crea lo store con createNutrevoStore e il suo TokenStorage (localStorage sul web, AsyncStorage o expo-secure-store su mobile), come funziona il baseQueryWithReauth con un solo rinnovo alla volta, l'ordine del middleware degli errori, il bus di eventi ApiErrorEvent e onApiError invece di toast dentro al middleware, la whitelist con il suo reason obbligatorio, e cosa è vietato (fetch, axios, queryFn, try/catch, dati del server nelle slice).
---

# Nutrevo — client REST e gestione degli errori (`@nutrevo/api-client`)

Questo pacchetto lo usano **web e mobile**. Tutto ciò che scrivi qui gira anche su React Native: non esiste `window`, non esiste il DOM.

## La regola, in tre righe
1. **Ogni chiamata HTTP passa da RTK Query.** Niente `fetch`, `axios`, `XMLHttpRequest`, niente client a mano. L'unico `fetch` del progetto è `fetchBaseQuery` dentro `baseApi.ts`.
2. **Gli endpoint si generano**, non si scrivono: `npm run api:codegen` legge `contracts/openapi.json`.
3. **Gli errori si gestiscono in un posto solo**, il middleware. Nei componenti niente `try/catch` né avvisi di rete.

## I pezzi

```
baseApi.ts              createApi vuoto: reducerPath, baseQuery, tagTypes, endpoints: () => ({})
generated/              GENERATO da npm run api:codegen, un file per tag. Mai a mano
enhanced/               enhanceEndpoints: tag, invalidazioni, transformResponse. Esporta gli hook pubblici
middleware/apiError/    middleware.ts · whitelist.ts · normalize.ts · types.ts
slices/                 solo stato dell'interfaccia (auth, preferenze)
store.ts                createNutrevoStore(options) — la fabbrica dello store, usata da entrambe le app
hooks.ts                useAppDispatch / useAppSelector tipizzati
openapi-config.ts       configurazione di @rtk-query/codegen-openapi (in radice del pacchetto)
index.ts                riesportazioni pubbliche
```

**Le app importano gli hook da `enhanced/`, mai da `generated/`.** `generated/` si rigenera e perde qualunque modifica: se un file generato sembra sbagliato, è sbagliato il contratto (skill `nutrevo-contracts`).

### `enhanced/`
Qui si aggiunge quello che OpenAPI non sa:

```ts
export const lookupsApi = generatedLookupsApi.enhanceEndpoints({
  addTagTypes: ["Lookup", "Product"],
  endpoints: {
    createLookup: { invalidatesTags: ["Lookup"] },
    getLookup: { providesTags: (r) => [{ type: "Lookup" as const, id: r?.lookupId }] },
    selectLookupCandidate: { invalidatesTags: ["Lookup", "Product"] },
  },
});
export const { useCreateLookupMutation, useGetLookupQuery } = lookupsApi;
```

Niente `queryFn` scritto a mano: sarebbe una chiamata fuori contratto. `transformResponse` solo per adattare la forma al dominio, mai per nascondere un contratto sbagliato.

## Lo store si crea con `createNutrevoStore`
È l'unico modo di costruire lo store, e **l'unica differenza fra le due piattaforme**:

```ts
// apps/web
const store = createNutrevoStore({ baseUrl: "/api", tokenStorage: localStorageTokenStorage });
// apps/mobile
const store = createNutrevoStore({ baseUrl: API_URL, tokenStorage: secureStoreTokenStorage });
```

`TokenStorage` è un'interfaccia asincrona minima (`get`, `set`, `clear`): `localStorage` sul web, `AsyncStorage`/`expo-secure-store` su mobile. Un'app **non** costruisce `configureStore` per conto suo e **non** rimonta il middleware: se ti serve una differenza fra le piattaforme, passa un'opzione a questa fabbrica.

Il `baseQuery` è `fetchBaseQuery` con `Authorization: Bearer <token>` (tranne `login` e `refreshSession`) avvolto da `baseQueryWithReauth`: al `401` rinnova e ripete la richiesta, con **un solo rinnovo alla volta** — le altre richieste aspettano l'esito di quello in corso invece di scatenarne N.

## Il middleware degli errori
`middleware/apiError/middleware.ts`, montato da `createNutrevoStore` **dopo** `baseApi.middleware`. In ordine:

1. Intercetta le azioni con `isRejectedWithValue`.
2. `normalize.ts` produce un `AppApiError` unico — anche per errori di rete e di analisi del corpo — ricavando `endpointName`, stato HTTP, `code` e `traceId` dal corpo `problem+json`.
3. **Chiede alla whitelist se deve tacere.** Se sì non fa altro: l'azione prosegue e se ne occupa chi ha dichiarato la voce.
4. Altrimenti decide per tutti: `401` → fine sessione; `5xx` e rete assente → errore generico; `4xx` → messaggio tradotto a partire dal `code`.
5. Registra l'errore (`traceId` compreso) **una volta sola**.

### La presentazione non la fa il middleware
Qui si sbaglia. Il middleware gira anche su React Native: **non può toccare il DOM, né chiamare una libreria di toast del web**. Emette un evento tipizzato su un piccolo bus:

```ts
emitApiError(event: ApiErrorEvent)      // dentro al middleware
onApiError((event) => { ... })          // ogni app registra il suo modo di mostrarlo
```

Il web registra un toast di `design-system/web`; mobile registra un `Alert`. La registrazione sta **nell'app**, non nel pacchetto. Se in un file di `api-client` compare `document`, `window.alert` o un import di una libreria di interfaccia, la revisione lo respinge.

## La whitelist
`middleware/apiError/whitelist.ts` è l'**unico** modo di sottrarre un errore al middleware.

```ts
export const API_ERROR_WHITELIST: ApiErrorWhitelistEntry[] = [
  { endpoint: "login", status: 401, code: "invalid_credentials",
    reason: "Il form di login mostra l'errore sotto il campo password" },
  { endpoint: "createLookup", status: 404, code: "product_not_found",
    reason: "La schermata propone la ricerca AI invece di un avviso" },
];
```

- Una voce vale se **tutti** i campi dichiarati combaciano; quelli omessi non vincolano. `endpoint` accetta una stringa o un elenco. `reason` è **obbligatorio** e dice chi gestisce l'errore al posto del middleware.
- Chi aggiunge una voce **deve** gestire quell'errore dove serve: una whitelist senza gestione è un errore che sparisce in silenzio.
- Un `422` gestito da un form va in whitelist con il suo motivo (skill `nutrevo-forms`).
- Se stai per scriverci `status: 500` o una voce senza `endpoint`, fermati e chiedi.

## Cosa è vietato
- `fetch` / `axios` / `XMLHttpRequest` fuori da `baseApi.ts`.
- Endpoint scritti a mano, modifiche dentro `generated/`, `queryFn` personalizzati.
- `try/catch` attorno a `unwrap()` per mostrare un avviso di rete: lo fa il middleware.
- Copiare una risposta in una slice (`useEffect` + `dispatch(setProducts(data))`): i dati del server vivono nella cache RTK Query e si leggono con l'hook o con un selettore su di essa.
- `refetch()` a mano dove basta un `invalidatesTags`.
- DOM, toast o `Alert` dentro al middleware: solo `emitApiError`.
- Mettere in whitelist un errore per farlo smettere di dare fastidio.

## Prima di dire «fatto»
- `npm run api:codegen` eseguito dopo ogni cambio di contratto, generato committato;
- `npm run lint` verde: il divieto di `fetch`/`axios` fuori da `baseApi.ts` è un lint, non un'opinione;
- `npm run typecheck` verde;
- test di unità verdi su `normalize.ts`, `whitelist.ts` e l'ordine del middleware se li hai toccati;
- ogni voce nuova di whitelist ha `reason` **e** una gestione vera;
- niente import di piattaforma nel pacchetto: deve continuare a compilare per Expo.
