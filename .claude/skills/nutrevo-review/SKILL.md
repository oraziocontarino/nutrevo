---
name: nutrevo-review
description: Usa in Nutrevo quando rivedi il lavoro di un altro agente o un insieme di modifiche prima del commit. Dà il metodo (si parte dal brief, poi le regole che non si discutono, poi il merito), la lista di controllo meccanica da cercare con grep (fetch o axios fuori da baseApi.ts, endpoint scritti a mano, try/catch attorno a unwrap, any/as/@ts-ignore, frecce di dipendenza all'indietro fra i pacchetti, _id nei contratti, voci di whitelist senza reason o senza gestione nel componente, finti con corpi fuori contratto, soglie o fasce scritte a mano nel client, testo tradotto in un contratto al posto di una labelKey, componenti del design system che ricevono oggetti di dominio, waitForTimeout, collection senza prefisso nv_, segreti), cosa guardare nel merito (contratto, confini, determinismo del punteggio, AI validata, test che provano il comportamento), e come si scrive l'esito distinguendo difetto da preferenza.
---

# Nutrevo — revisione

Si rivede il **diff**, non il repository. Nell'ordine: il brief, le regole che non si discutono, il merito.

## Giro zero: il brief
Prima del codice, due domande. **Fa quello che il brief chiede?** E **tocca solo i file del brief?** Una modifica fuori perimetro si segnala sempre, anche quando migliora le cose. Se il brief non diceva «deve essere verde», dillo nell'esito: è un difetto del brief, non dell'agente.

## Primo giro: le regole che non si discutono
Controlli meccanici. **Cercali con `grep` sul diff prima di leggere il codice.**

| Regola | Come si vede |
|---|---|
| HTTP solo RTK Query | `grep -nE "\b(fetch|axios|XMLHttpRequest)\b"` fuori da `frontend/packages/api-client/src/baseApi.ts` → difetto |
| Client solo generato | modifiche dentro `frontend/packages/api-client/src/generated/` o in `contracts/openapi.json` → difetto: si cambia la sorgente e si rigenera |
| Endpoint a mano | `injectEndpoints` o `queryFn` fuori dal generato; URL `/api/...` scritto in un componente o in un hook → difetto |
| Errori solo nel middleware | `grep -n "unwrap()"` con un `try/catch` attorno, o `error.status ===` in un componente → difetto |
| Whitelist motivata | voce nuova senza `reason`, o senza gestione vera nel componente, o senza il suo test → difetto |
| Form | `useState` per campo, validazione a mano, schema duplicato invece di `zodResolver` + schema dei contratti → difetto |
| Schemi solo Zod | `interface` nuova per dati di rete, Yup/Joi/class-validator → difetto |
| TypeScript stretto | `grep -nE "\bany\b|\bas \b|@ts-ignore"` → difetto, salvo `as` con un type guard scritto accanto o `@ts-expect-error` con motivo. **`any`, `!` e `@ts-ignore` li blocca già Biome: se li vedi, il lint non è stato lanciato.** Di `as`, Biome blocca solo `{ … } as T` su un literal di oggetto (plugin GritQL): **l'`as` di restringimento non lo verifica nessuno strumento, è questa riga di grep l'unico controllo** — leggilo sempre, non darlo per coperto |
| Corpo di richiesta asserito | un `as` su ciò che si passa a una mutazione → difetto: si usa `parseRequestBody` di `@nutrevo/api-client`, che valida. Un `as` senza `parse` davanti manda al server un corpo che il contratto rifiuterebbe |
| Frecce all'indietro | import di `api-client`/`business-logic` dentro `design-system`; import di `design-system`, `react-dom` o `react-native` dentro `business-logic`; import di React, Fastify o Mongo dentro `contracts` → difetto |
| Mongo solo dai repository | `Collection`, `ObjectId` o `app.db` fuori da `backend/src/repositories/` → difetto |
| Prefisso e `_id` | nome di collection senza `nv_`, o scritto a mano invece che dalla costante; `_id` che compare in uno schema di `contracts/` o in una risposta → difetto |
| Rotte con schema | rotta Fastify senza `schema.response` → difetto |
| Errori del backend | `throw new Error("...")` in una rotta, o un `code` non presente in `ProblemCodeSchema` → difetto |
| AI validata | risposta del fornitore usata senza passare da uno schema Zod; testo dell'AI interpretato come istruzione; chiave nei log o in `nv_ai_calls` → difetto, la chiave **fermarsi subito** |
| Punteggio deterministico | `Date.now()`, `Math.random()`, ordine di `Object.keys` o una chiamata di rete dentro `contracts/src/domain/`; qualunque peso, soglia o formula **riscritta** nel backend o nel frontend invece di presa da `scoreRecipe()`; un criterio in meno o in più dei **sette** (`…`, `additives`, `energyDensity`) → difetto |
| Soglie nel client | numeri di soglia o fasce scritti in un componente, in un hook o in una app invece di arrivare dal `CriterionScore` o da `contracts/src/domain/scoring.ts` → difetto |
| Chiavi, non frasi | testo destinato all'utente dentro uno schema di `contracts/` al posto di una `labelKey`/`descriptionKey` stabile → difetto |
| Primitive nel design system | componente di `design-system` che riceve un `CriterionScore`, un `Additive`, un `Evaluation` o un altro oggetto di dominio invece di primitive (`ScaleBar` vuole `bands`, `value`, `min`, `max`) → difetto |
| Niente saga | import nuovo da `redux-saga` → difetto |
| Dati del server in una slice | `dispatch(set...(data))` dentro un `useEffect` che legge una query → difetto |
| Finti | corpo che non passa dagli schemi di `@nutrevo/contracts`; finto fuori da `e2e/`; più di 3 candidati in un `LookupResult` → difetto |
| Test stabili | `grep -n "waitForTimeout"`, selettori CSS o `nth-child` in `e2e/` → difetto |
| Versioni | `^` o `~` in un `package.json`, dipendenza nuova non concordata → difetto |
| Segreti | valori che sembrano chiavi o password in file tracciati → **fermarsi subito** |

## Secondo giro: il merito
- **Il contratto è giusto?** Campi opzionali che dovrebbero essere obbligatori, `z.any()`, date come `Date` invece di stringa ISO, unioni non discriminate, `operationId` che non dice il verbo.
- **Il confine è rispettato?** Rotta che parla con Mongo, servizio che costruisce HTML, componente che importa dal generato, logica che web e mobile riscriverebbero uguale e che quindi è un hook di `business-logic`.
- **Il versionamento regge?** Una proposta approvata crea una nuova valutazione con `version`, `supersedes`/`supersededBy`; la precedente resta. Un `updateOne` che sovrascrive una valutazione pubblicata, o una cancellazione, è un difetto.
- **I test provano il comportamento o l'implementazione?** Un test end-to-end che seleziona per CSS è fragile; un test che verifica che una funzione ne chiami un'altra non prova niente. Il difetto corretto porta con sé il test che l'avrebbe visto.
- **Si capisce dal nome?** Nomi che descrivono il mestiere, non il tipo (`candidatesByScore`, non `dataMap`).
- **Il diff è grande quanto l'attività?**

## Difetto o preferenza
**Un difetto** è una regola di `CLAUDE.md` o di una skill violata, un errore di correttezza, un test che mente, un segreto. **Una preferenza** è tutto il resto: come avresti scritto tu quella funzione, un nome che ti piace meno, una riscrittura che non cambia comportamento.

Le preferenze **non si segnalano come difetti**: o si tacciono, o si scrivono come «Nota», o — se pensi davvero che debbano valere per tutti — si propongono come **regola nuova** all'Orchestratore, non come correzione di questo diff. La formattazione non si segnala mai: ci pensa il formattatore.

## Esito
Breve, in italiano, **ordinato per gravità**:
1. **Blocca** — regola violata, difetto di correttezza, segreto.
2. **Da sistemare** — qualità, test mancante, nome confuso.
3. **Nota** — osservazione senza azione, preferenze comprese.

Per ogni voce: **`percorso:riga`**, una frase sul difetto, una frase sulla **correzione proposta**. Niente riscritture integrali nel testo della revisione.

Se nulla blocca, dillo in una riga: «Nessun blocco; N da sistemare».
