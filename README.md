# Nutrevo

Valutazione del cibo per animali. Si chiede un prodotto: se è già a database la sua valutazione
si serve subito, altrimenti lo cerca l'AI sul web, se ne estrae la ricetta, un motore
deterministico la valuta sui sette criteri e il prodotto viene censito. Chi legge una valutazione
può proporne una modifica: la proposta nasce «da confermare» e un amministratore la approva o la
rifiuta dal pannello di amministrazione.

Tre superfici — web (React), mobile (React Native/Expo), backend (Fastify + MongoDB) — e la
logica di dominio scritta una volta sola.

## Come si parte

Serve Node **24.16.0** (`.nvmrc`), Docker, e l'istanza MongoDB condivisa della macchina
(contenitore `casita-mongodb`) già in funzione.

```bash
nvm use                 # 24.16.0
npm ci

npm run build           # nginx serve frontend/apps/web/dist: va costruito prima

tools/stack mongo-init  # crea l'utente nutrevo_app e le collection nv_ in db_nutrevo
tools/stack up          # nginx + (con --backend) l'API in watch
npm run seed            # 10 prodotti, le loro valutazioni e gli additivi
npm run user:create     # il primo account: senza di lui non si fa login
```

`tools/stack mongo-init` è **interattivo**: chiede le credenziali di root di Mongo al terminale e
non le legge da nessun file, perché appartengono a un altro progetto della macchina. Senza un
terminale fallisce e lo dice. È idempotente, e `up` non ne ha bisogno.

**`npm run user:create` richiede anch'esso un terminale**, per la stessa ragione: chiede email,
nome visualizzato, ruolo (`user` o `admin`) e password con conferma, e non le legge né da un file
né da un argomento della riga di comando — un argomento finirebbe nella cronologia della shell e
nella lista dei processi. La password non compare mentre la si digita e non viene mai stampata.
Non esiste un endpoint di registrazione: questo comando è l'unico modo di avere un account, e un
ruolo `admin` è l'unico modo di entrare nel pannello di amministrazione.

Quando lo stack è su:

| Cosa                 | Dove                                       |
| -------------------- | ------------------------------------------ |
| Applicazione web     | https://localhost:8445                     |
| API attraverso nginx | https://localhost:8445/api/                |
| Backend diretto      | http://127.0.0.1:3002 (solo da localhost)  |
| Salute               | https://localhost:8445/api/health          |

Il gateway parla **TLS** con un certificato autofirmato generato da `tools/stack` in
`infra/secrets/`: al primo accesso il browser avvisa e l'eccezione va accettata una volta. Non è
pignoleria — `getUserMedia` esiste solo in un contesto sicuro, quindi **senza https la scansione del
codice a barre non funziona da telefono**. Un vecchio collegamento in `http://` viene rimandato da
solo sulla porta giusta.

`tools/stack status` dice se tutto risponde, `tools/stack logs` mostra i log, `tools/stack down`
spegne. Per far girare il backend sul Mac invece che nel contenitore:
`NV_API_UPSTREAM=host.docker.internal:3002 tools/stack up` e `npm run dev:backend`.

## La mappa del repository

Monorepo npm workspaces orchestrato da Nx: nove progetti.

| Cartella                            | Pacchetto                 | Cosa ci vive                                                               |
| ----------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| `contracts/`                        | `@nutrevo/contracts`      | Schemi Zod di dominio e di rete, registro OpenAPI, **motore di punteggio** |
| `backend/`                          | `@nutrevo/backend`        | Fastify + MongoDB: rotte, repository, servizi, fornitore AI, seed          |
| `frontend/packages/api-client/`     | `@nutrevo/api-client`     | Store RTK Query: `baseApi`, endpoint generati, middleware degli errori     |
| `frontend/packages/business-logic/` | `@nutrevo/business-logic` | Hook condivisi, senza JSX e senza piattaforma                              |
| `frontend/packages/design-system/`  | `@nutrevo/design-system`  | Token più due implementazioni: `web/` (react-aria-components) e `mobile/`  |
| `frontend/packages/i18n/`           | `@nutrevo/i18n`           | Ogni parola che l'interfaccia mostra, in italiano                          |
| `frontend/apps/web/`                | `@nutrevo/web`            | React + Vite, pannello di amministrazione, suite end-to-end                |
| `frontend/apps/mobile/`             | `@nutrevo/mobile`         | React Native (Expo), gli stessi hook                                       |
| `tools/tsc7/`                       | `@nutrevo/tsc7`           | `nutrevo-tsc`, il richiamo al compilatore TypeScript 7                     |

Fuori dai workspace: `infra/` (compose, nginx, Mongo), `tools/stack`, `tools/codemods/`,
`docs/tech/`, `.claude/`.

Le dipendenze vanno in una direzione sola, e il lint la impone:

```
contracts ─┬─► backend
           ├─► i18n ────────────────────────────┬──► apps/web    ──► design-system/web
           └─► api-client ──► business-logic ───┴──► apps/mobile ──► design-system/mobile
design-system/tokens ──► design-system/{web,mobile}
```

## Il flusso contract-first

1. Si scrive o si cambia uno schema Zod in `contracts/src/`.
2. Lo si registra in `contracts/src/registry.ts` con percorso, metodo, stati e corpi.
3. `npm run contracts:build` rigenera `contracts/openapi.json`, che è committato.
4. `npm run api:codegen` rigenera `frontend/packages/api-client/src/generated/`.
5. Il backend valida ingresso e uscita con gli stessi schemi.
6. Nessuno scrive a mano `openapi.json` né i file generati: si cambia lo schema e si rigenera.

`npm run contracts:check` rifà i due passaggi e fallisce se qualcosa è fuori allineamento. Oggi la
superficie è di **26 operazioni HTTP**; `docs/tech/API.md` le elenca.

## I comandi

| Comando                                          | Cosa fa                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| `npm run verify`                                 | Il cancello: typecheck, lint, formato, contratti, unità, end-to-end |
| `npm run typecheck`                              | `nutrevo-tsc --noEmit` su ogni progetto                             |
| `npm run lint`                                   | Biome su tutto il repository (`lint:fix` corregge)                  |
| `npm run format:check`                           | Formattazione (`npm run format` riscrive)                           |
| `npm run contracts:check`                        | Contratti e client generati allineati alla sorgente                 |
| `npm run test:unit`                              | Vitest su sei progetti: **867 test**                                        |
| `npm run test:e2e`                               | Playwright headless, API tutte finte: **48 percorsi**               |
| `npm run dev:web` · `dev:backend` · `dev:mobile` | Le tre superfici in watch                                           |
| `npm run graph`                                  | Il grafo Nx delle dipendenze                                        |

Ogni progetto espone i propri target a Nx: `npx nx show project @nutrevo/web` li elenca. Web,
backend e mobile si avviano indifferentemente da riga di comando o da Nx Console.

## Le scelte che sorprendono

- **Il motore di punteggio sta in `contracts/`, non nel backend.** Il frontend deve saper spiegare
  un voto senza richiamare il server, e deve combaciare al centesimo con quello che il server ha
  scritto: un'unica funzione pura, usata da entrambi (e dal seed).
- **Il design system non importa i contratti.** `ScoreGauge` prende `score: number`, non una
  `Evaluation`. Un componente riceve primitive ed etichette, mai oggetti di dominio.
- **Due compilatori TypeScript.** `typescript-native` (alias di TypeScript 7.0.2, nativo in Go) è
  il compilatore; `typescript` 6.0.3 resta per gli strumenti che fanno `require("typescript")`,
  perché la 7 non ha API JavaScript. Entrambi dichiarano il binario `tsc`, quindi **negli script
  si scrive sempre `nutrevo-tsc`**: chi vince `node_modules/.bin/tsc` dipende dall'ordine
  d'installazione.
- **Catalogo, schede e classifiche sono pubblici; il lookup è autenticato.** È l'unica operazione
  che costa a ogni chiamata, perché dietro c'è l'AI.
- **Gli errori HTTP si gestiscono in un posto solo**, il middleware RTK Query in
  `frontend/packages/api-client/src/middleware/apiError/`. L'unico modo per sottrarne uno è una
  voce nella whitelist accanto, con il **motivo** scritto, e chi la aggiunge lo gestisce nel
  componente.
- **Senza chiave AI il progetto funziona per intero.** `NUTREVO_AI_PROVIDER` vale `fake` per
  impostazione predefinita e il fornitore finto copre tutti i percorsi, errori compresi.
- **`directConnection=true&authSource=db_nutrevo` nell'URI di Mongo non è facoltativo.** Il replica
  set annuncia il nome interno `mongo:27017`, che dall'host non si risolve: senza quel parametro il
  driver fallisce la selezione del server con un errore che sembra tutt'altro.
- **`business-logic` restituisce chiavi, mai frasi.** Le parole stanno in `@nutrevo/i18n`, e sono
  le app a cucire hook, etichette e componenti.

## Dove guardare dopo

- `CLAUDE.md` — le regole che non si discutono, e perché.
- `docs/tech/API.md` — la superficie HTTP, operazione per operazione.
- `docs/tech/STATUS.md` — a che punto è il progetto.
- `.claude/skills/` — una guida per area: contratti, backend, api-client, business-logic, design
  system, form, finti, infra, test.
