---
name: nutrevo-architecture
description: Usa in Nutrevo sempre, prima di creare, spostare, dividere o rinominare un file, prima di decidere in quale pacchetto va una cosa nuova e prima di scrivere un brief per un agente. Dice com'è fatto il monorepo npm workspaces orchestrato da Nx (contracts, backend, frontend/packages, frontend/apps), qual è la direzione delle dipendenze e quali frecce il lint vieta, dove vanno schemi, endpoint, hook, componenti, regole di dominio e accessi a Mongo, la regola «se web e mobile farebbero la stessa cosa è un hook di business-logic», le destinazioni (Cerca, Classifiche, Scansiona, I miei prodotti o Accedi da ospite — quattro sul web, più il tab Profilo sul telefono) con l'account nel menù dell'avatar, il pannello di amministrazione su entrambe le superfici (dal menù sul web, dentro Profilo sul telefono) con ogni decisione di moderazione in business-logic, e BarcodeScanner come unica eccezione di piattaforma, la regola che da ospite una voce privata non si disegna affatto, il percorso di valutazione di un prodotto (a database, AI, esatto/simili/niente) e il modello di brief per senior-worker e junior-worker.
---

# Nutrevo — architettura

Codice e commenti in inglese, documenti in italiano. I percorsi sono relativi alla radice del repository; i comandi si lanciano dalla radice.

## La direzione delle dipendenze

```
contracts ─┬─► backend
           ├─► i18n ────────────────────────────┬──► apps/web    ──► design-system/web
           └─► api-client ──► business-logic ───┴──► apps/mobile ──► design-system/mobile
design-system/tokens ──► design-system/{web,mobile}
```

**Nessuna freccia all'indietro.** Le quattro vietate, imposte da `no-restricted-imports` in `npm run lint`:

| Freccia vietata | Perché |
|---|---|
| `design-system` → `api-client`, `business-logic` o `i18n` | Un componente riceve dati **e etichette** per proprietà; non sa che esiste un server |
| `business-logic` → `design-system`, `i18n`, `react-dom`, `react-native` | Deve girare identico sulle due piattaforme, e restituire chiavi, mai frasi |
| `i18n` → `api-client`, `business-logic`, `design-system` | È una foglia: tiene le parole legate agli enum di `contracts` e a nient'altro |
| `contracts` → React, Fastify, Mongo, DOM | Gira sia in Node sia nel browser sia in Expo |
| `apps/web` ↔ `apps/mobile` | Se serve a entrambe, è `business-logic` o `contracts`, non una copia |

È l'app a cucire hook e componenti. Il controllo è nel lint, non nelle buone intenzioni.

## Le cartelle

```
contracts/src/
  schemas/        uno Zod per area: common · problem · auth · product · evaluation · lookup ·
                  reviewEdit · discovery (alternative, classifiche) · me (preferiti, cronologia, preferenze)
  domain/         TUTTO il calcolo puro e condiviso: scoring.ts (pesi, soglie, scoreRecipe),
                  ingredients.ts (tassonomia degli ingredienti), grade.ts (punteggio→lettera) + test Vitest
  registry.ts     l'unico posto dove si descrive la superficie HTTP
  openapi.ts      script che emette ../openapi.json (generato e committato) · index.ts solo riesportazioni

backend/src/
  routes/         una cartella per tag: health · auth · products · lookups · reviewEdits · admin ·
                  rankings · me. Rotte sottili
  repositories/   accesso a Mongo, uno per collection, sempre con prefisso nv_
  services/       logica applicativa del server (ricerca, estrazione, censimento)
  domain/         glue non puro del dominio. Il punteggio NON si ricalcola qui: si chiama
                  scoreRecipe() di @nutrevo/contracts e se ne persiste l'esito
  ai/             l'interfaccia AiProvider e le sue due implementazioni (vera e finta). I prompt vivono qui
  plugins/        plugin Fastify (mongo, errori problem+json, salute) · config.ts · server.ts · app.ts

frontend/packages/api-client/src/   baseApi · generated/ · enhanced/ · middleware/apiError/ · slices/ · store.ts
frontend/packages/business-logic/src/         gli hook condivisi, una cartella per area del dominio
    lookup/ products/ evaluations/ reviewEdits/ admin/ session/ forms/ errors/ discovery/ me/ scan/
    nessun JSX, nessun import di piattaforma, nessun import di design-system
frontend/packages/design-system/src/          tokens/ · web/ (react-aria-components) · mobile/ (React Native)
frontend/packages/i18n/src/                   le parole: text/ (una per area) · lexicon/ (un record per enum) ·
    translate.ts · format.ts · numbers.ts · options.ts · coverage.test.ts (una voce per valore, nessuna orfana)
frontend/apps/web/src                         viste React + Vite · e2e/mocks/ (MockType) e e2e/tests/
frontend/apps/mobile/src                      schermate Expo: montano gli stessi hook, componenti mobile
infra/ (compose, nginx, Mongo) · tools/ (stack, codemods/) · docs/tech/ · .claude/
```

## Dove va una cosa nuova

| Voglio aggiungere… | Va in… | Perché |
|---|---|---|
| un campo in una risposta API | `contracts/src/schemas/<area>.ts`, poi si rigenera | La forma dei dati di rete ha un posto solo |
| un endpoint | `contracts/src/registry.ts` + `backend/src/routes/<tag>/` | Prima il contratto, poi l'implementazione |
| un tipo che viaggia in rete | uno schema Zod in `contracts/`, mai una `interface` | I tipi si ricavano con `z.infer` |
| un tipo di una sola schermata | accanto al componente che lo usa | Non è un contratto |
| una regola di punteggio o di voto | `contracts/src/domain/` | La usano backend (calcolo) e frontend (spiegazione) |
| un accesso a Mongo | `backend/src/repositories/` | Una rotta non parla con il database |
| una chiamata all'AI | `backend/src/ai/` dietro `AiProvider` | Il frontend non conosce né fornitore né chiave |
| logica che serve a web **e** mobile | un hook in `business-logic` | Vedi la regola qui sotto |
| stato dell'interfaccia (modali, filtri, preferenze) | una slice in `api-client/src/slices/` | Le slice contengono solo stato di interfaccia |
| dati che arrivano dal server | **da nessuna parte**: restano nella cache RTK Query | Copiarli in una slice è un bug con due verità |
| un componente senza dominio | `design-system/src/web` **e** `…/mobile` | Due implementazioni, token condivisi |
| una frase, un'etichetta, un formato o un elenco di opzioni | `frontend/packages/i18n/src/` | Un dizionario solo: due copie divergono in silenzio, e le etichette accessibili nessuno le rilegge |
| una voce di whitelist degli errori | `api-client/src/middleware/apiError/whitelist.ts` | Con `reason` e la gestione vera nel componente |
| alternative di un prodotto | contratto in `contracts/src/schemas/discovery.ts`, rotta `backend/src/routes/products/`, hook `useProductAlternatives` | Stessa categoria e specie, voto migliore: è una lettura, non un giudizio |
| classifiche per categoria | `schemas/discovery.ts` + `backend/src/routes/rankings/` + `useRankings` / `useRanking` | Ordinano per `overallScore`, non ricalcolano nulla |
| cronologia, preferiti, preferenze alimentari | `schemas/me.ts` + `backend/src/routes/me/` + `useHistory`, `useFavorites`, `useDietaryPreferences` | Sono dati dell'utente, non dello stato dell'interfaccia |

## Le destinazioni

**Cerca · Classifiche · Scansiona · I miei prodotti**: quattro sul web. Sul telefono c'è anche il tab **Profilo**, quinto. Le schermate vivono in `apps/web/src` e `apps/mobile/src`, ma montano gli **stessi** hook di `business-logic`.

**L'account non è una destinazione sul web**: ci si arriva dall'icona del profilo che apre un menù a discesa — `AppBar` sul telefono, piede del rail sopra — e dal `Drawer`. Lì stanno Profilo, **Amministrazione** (proposte di modifica e segnalazioni di prodotto, solo admin) ed Esci; da ospite Accedi e Registrati. **Sul telefono il tab Profilo resta**, perché su un'app nativa il tab account è la convenzione e non c'è una barra in alto dove mettere un avatar: è l'unica divergenza voluta fra le due superfici, e va mantenuta tale — non «sistemata» per simmetria.

**Il pannello di amministrazione sta su entrambe le superfici**, e fino al 16 dicembre 2026 questo documento diceva il contrario. È cambiato perché è cambiato il lavoro: finché la coda era una sola — le proposte di modifica — era lavoro da scrivania; le segnalazioni di prodotto arrivano invece da chi ha la scatola in mano, e chi le chiude ha spesso lo stesso telefono in tasca. Sul web ci si arriva dal menù dell'account; **sul telefono dalla schermata Profilo**, solo per chi è admin — non diventa una destinazione della barra, che resta a quattro per la ragione scritta sopra. La conseguenza vincola chi scrive codice: **nessuna decisione di moderazione dentro una schermata.** Coda, filtri, transizioni di stato, approvazione, rifiuto con la sua motivazione, conferma di un'azione irreversibile e riversamento degli errori stanno in hook di `@nutrevo/business-logic`, che le due superfici montano identici. Vale per **entrambe** le code, e le due si usano allo stesso modo di proposito: per ciascuna un hook di coda per il gesto che non chiede parole (`useAdminReviewEditQueue.approve`, `useAdminProductReportQueue.take`) e un hook di form accanto per la decisione che una motivazione la pretende (`useReviewEditDecisionForm`, `useProductReportDecisionForm`). Un pannello in cui due code si usano in due modi diversi è un pannello che si impara due volte. Il confronto fra due stati — la valutazione com'è e come la proposta la farebbe diventare — è una **funzione pura** (`reviewEditComparison`), non un hook, e torna chiavi e numeri, mai frasi: il web lo disegna in tabella, il telefono in verticale, il risultato è lo stesso. Da ora ogni cambiamento al pannello va fatto due volte, e l'unica cosa che impedisce alle due versioni di divergere è che la decisione stia in un posto solo.

Tre cose che questo elenco ha già smentito una volta, e che vanno lette come vincoli e non come cronaca:

- **«Alternative» non è una destinazione.** Senza un prodotto quella pagina è vuota per definizione: vive dentro la scheda prodotto, e la rotta `/alternative/:productId` resta solo per i collegamenti. **«Cronologia» e «Preferiti» non sono due destinazioni**: sono le due schede di «I miei prodotti», perché rispondono alla stessa domanda.
- **Scansiona è la terza, disegnata più in grande e rialzata, e sta al centro.** Gli slot della barra sono **sempre dispari**: con quattro destinazioni la barra del telefono riceve in coda uno slot di riempimento, che occupa la larghezza di una voce e non è una voce — niente etichetta, niente icona, `aria-hidden`, fuori dal percorso di tabulazione. La regola sta dove si costruiscono gli slot, così torna da sé a nulla quando le destinazioni tornano dispari. Sul rail verticale non esiste.
- **La fotocamera della pagina di scansione parte da sola e dentro l'inquadratura non c'è nessun comando.** Premere «Scansiona» è il consenso; letto un codice, l'inquadratura si chiude e la ricerca parte da sé. Il caricamento di una foto compare solo dove la fotocamera non si può usare.

**La quarta destinazione è l'unica che cambia con la sessione**: da ospite «I miei prodotti» non c'è e al suo posto sta **Accedi**. Da ospite **una voce privata non si disegna affatto** — niente riquadri «Accedi per vedere la tua cronologia», niente stella che rimanda al modulo, niente voce che risponde «prima accedi». Una rotta privata chiesta per indirizzo (segnalibro, collegamento vecchio, deep link) manda all'accesso portandosi dietro da dove si veniva, e ci riporta subito dopo.

`BarcodeScanner` è **l'unica eccezione di piattaforma** del progetto: stesso nome e stesse proprietà (`onDetected(barcode)`) in `design-system/web` e `design-system/mobile`, due implementazioni diverse — `expo-camera` su mobile, `BarcodeDetector` con ripiego sul caricamento di un'immagine sul web. Ovunque altrove la differenza si ferma allo stile; qui arriva fino all'implementazione, e va detto a voce alta.

La pagina **Metodo di valutazione** si disegna da `contracts/src/domain/scoring.ts` — pesi, criteri e soglie veri, letti a runtime. È una conseguenza voluta dell'architettura: la pagina che spiega il voto **non può mentire**, perché legge la stessa sorgente che lo calcola.

## La regola che decide quasi tutto

**Se una schermata web e la sua gemella mobile farebbero la stessa cosa, quella cosa è un hook di `business-logic`.** Nei componenti resta il montaggio: campi, etichette, disposizione. Prima di scrivere una funzione dentro `apps/web/src`, chiediti se la schermata mobile la riscriverebbe uguale: se sì, è nel pacchetto sbagliato. Stesso ragionamento un gradino sotto: se servisse anche al backend, non è `business-logic`, è `contracts/src/domain/`.

## Il percorso che conta

Da tenere a mente quando si tocca qualunque pezzo, dai contratti alle schermate: una richiesta di valutazione si serve dal database se il prodotto c'è; altrimenti l'AI cerca sul web e o trova l'occorrenza esatta (estrazione della ricetta, punteggio, censimento), o propone i tre prodotti più vicini con «non è tra questi», o non trova niente.

I quattro esiti sono i quattro `status` di `LookupResult` (`resolved`, `candidates`, `not_found`, `pending`). «Non è tra questi» **non** è un candidato: è una variante della richiesta di `selectLookupCandidate`. L'AI estrae e motiva, **il voto lo calcola il motore deterministico**: così si spiega e si prova con un test.

## Modello di brief (lo scrive l'Orchestratore)

```
## Obiettivo
<una frase: cosa deve essere vero alla fine>

## Mappa del lavoro
- file da toccare, con funzioni o righe
- file da leggere e basta
- skill da caricare: <elenco>

## Regole che contano qui
- <3-5 righe, prese da CLAUDE.md o dalla skill>

## Passi
1. ...

## Deve essere verde
- npm run typecheck · npm run lint · <altro>

## Perimetro
Non toccare: <elenco>
```

Un brief senza «Deve essere verde» non è un brief: l'agente non sa quando ha finito.

## Scegliere l'agente
- **junior-worker (Sonnet):** i passi sono tutti scritti e non c'è da decidere nulla. Codemod da eseguire, spostamenti, rinomine, N componenti su un modello dato, suite di test, raccolta esiti.
- **senior-worker (Opus):** serve giudizio. Contratti, middleware, backend, AI, motore di punteggio, diagnosi, scrittura del codemod.
- **Nel dubbio: un codemod scritto dal senior, eseguito dal junior.** Costa meno di entrambi e lascia una traccia rieseguibile in `tools/codemods/`.
