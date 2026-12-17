---
name: nutrevo-infra
description: Usa in Nutrevo quando tocchi infra/ (compose, nginx, Mongo), tools/stack, le variabili d'ambiente, le porte, i segreti, la cache Nx o la pipeline di CI, e quando lo stack locale non parte o /api/ risponde 503. Dice che Mongo è un'istanza condivisa della macchina (container casita-mongodb) con un database per progetto (db_nutrevo) e come ci si collega senza toccarla, quali porte appartengono a nutrevo (nginx 8445, backend 127.0.0.1:3002) e quali a runecat e a trip-planner, come si creano utente e collection con il prefisso nv_, come si aggiunge una collection, i comandi di tools/stack (up, mongo-init, status, logs, down, reset --yes), come si fa girare il backend sul Mac invece che nel contenitore con NV_API_UPSTREAM, e le regole su segreti e versioni delle immagini.
---

# Nutrevo — infrastruttura locale

Nutrevo **non fa girare un database suo**: usa il MongoDB condiviso della macchina. Ha un nginx suo e un progetto compose dedicato, `nutrevo-dev`.

**Regola prima di tutte: `casita-mongodb` non si tocca.** Nessun comando di qui lo avvia, ferma, riavvia, ricrea o aggiorna, e nessuno tocca replica set, keyfile, volume o i database degli altri progetti (`db_runecat`, `db_runecat_test`). L'unica cosa che facciamo lì dentro è lanciare `mongosh`. **Non si legge nessun file di un altro progetto**, `.env` compresi: la password di root la digita l'utente al momento.

## La mappa
| Percorso | Cos'è |
|---|---|
| `infra/compose.yaml` | progetto `nutrevo-dev`: `nginx` e, dietro il profilo `backend`, l'API in watch |
| `infra/.env.example` | il modello tracciato, **senza valori segreti** |
| `infra/.env` | generato da `tools/stack up`, modo 600, **ignorato da git** |
| `infra/mongo/init/10_app_user.js` | utente `nutrevo_app` su `db_nutrevo` e collection `nv_`; idempotente |
| `infra/nginx/templates/nutrevo.conf.template` | il gateway: build del web + `/api/` |
| `infra/nginx/templates/snippets/headers.conf.template` | le intestazioni di sicurezza |
| `infra/secrets/` | chiavi locali che non stanno in `.env`; solo il segnaposto è tracciato |
| `tools/stack` | Python 3, sola libreria standard: l'unico modo di accendere e spegnere |
| `build/logs/stack.log` | l'uscita di compose; i comandi stampano **una riga JSON** |

## Le porte
| Porta | Di chi |
|---|---|
| `8443` | runecat (nginx) — **mai** |
| `8444` | trip-planner (nginx) — **mai** |
| `8445` | **nutrevo**: nginx, l'unica su `0.0.0.0` |
| `3002` | **nutrevo**: backend, solo `127.0.0.1`, per il debug |
| `27017` | il MongoDB condiviso (`casita-mongodb`), pubblicato su `127.0.0.1` — si usa, **non si pubblica da qui**. `8080`, `5005` sono di runecat, `3001` di trip-planner |

## Il MongoDB condiviso
Sul Mac gira **un solo MongoDB**, condiviso fra i progetti: container `casita-mongodb` (mongo 8.0, replica set `rs0` con keyfile, pubblicato su `127.0.0.1:27017`; il suo compose vive in `~/git/runecat/infra/`, ma il contenitore non è «di runecat»). **Non siamo ospiti di nessuno: siamo uno dei progetti.**

- **Un database per progetto, `db_<progetto>`.** Il nostro è `db_nutrevo`, ed è l'unico: niente database di prova, i test del backend girano su `mongodb-memory-server`.
- Utente **solo** `nutrevo_app`, con `readWrite` **e** `dbAdmin` su `db_nutrevo` e su nient'altro.
- **Ogni collection ha il prefisso `nv_`.** Il database è già dedicato, quindi il prefisso è ridondante, ma costa nulla e tiene leggibili i nomi in un backup che mescola progetti. Controllato due volte: in `tools/stack` e dentro Mongo.
- **URI dall'host:** `mongodb://nutrevo_app:<password>@127.0.0.1:27017/db_nutrevo?directConnection=true&authSource=db_nutrevo`. Da un container di un'altra stack (il nostro `backend`) al posto di `127.0.0.1` va `host.docker.internal`.
- **`directConnection=true` non è decorazione:** il replica set annuncia il nome interno `mongo:27017`, che fuori dalla sua rete non si risolve; senza quel parametro il driver fallisce la *server selection* con un errore che sembra tutt'altro. `authSource=db_nutrevo` perché l'utente è stato creato lì.
- `infra/compose.yaml` **non dichiara nessuna rete esterna**: i nostri container stanno solo su `nutrevo-dev_default` e raggiungono Mongo passando dall'host (`extra_hosts: host.docker.internal:host-gateway`). Una dipendenza in meno, e non conta più quale stack sia accesa.

### Aggiungere una collection
1. il nome, con prefisso `nv_`, in `backend/src/repositories/collections.ts` (è l'unico posto dove si scrive);
2. lo stesso nome nell'elenco `collections` di `infra/mongo/init/10_app_user.js`;
3. gli indici in `backend/src/plugins/mongo.ts`, creati all'avvio e idempotenti;
4. `tools/stack mongo-init`: crea solo ciò che manca, non cambia mai una password.

Una collection senza prefisso `nv_` non viene creata, non viene cancellata da `reset` e **non deve esistere**.

## `tools/stack`
| Comando | Cosa fa | Esempio |
|---|---|---|
| `up [--backend]` | genera `infra/.env` se manca (segreti casuali, modo 600), verifica che `casita-mongodb` sia sano e che `nutrevo_app` entri in `db_nutrevo`, accende e aspetta che sia sano. **Non chiede nessuna password di root** | `tools/stack up --backend` |
| `mongo-init` | utente, ruoli e collection `nv_` in `db_nutrevo`, dentro `casita-mongodb`. **Interattivo**: chiede utente e password di root al terminale | `tools/stack mongo-init` |
| `status` | stato e salute dei container, sonda del backend, `/api/health` via nginx | `tools/stack status` |
| `logs [backend\|nginx]` | i log, in coda | `tools/stack logs nginx --tail 50 -f` |
| `down` | ferma e rimuove **solo** i container di `nutrevo-dev`; i dati restano | `tools/stack down` |
| `reset --yes` | cancella **solo** le collection `nv_` di `db_nutrevo` e rimuove i container; senza `--yes` elenca e non tocca nulla. Rifiuta qualunque altro nome di database | `tools/stack reset` |
| `help` | la docstring d'uso | `tools/stack help` |

Uscite: `0` tutto bene, `1` il comando è andato ma ha trovato un problema, `2` errore d'uso o d'ambiente. Se `casita-mongodb` non c'è o non è sano, `up` si ferma e lo dice: **non prova ad accenderlo**, lo accende l'utente. Se `mongo-init` parte senza un terminale, fallisce con `serve un terminale`: non cerca la password altrove.

## Il backend sul Mac invece che nel contenitore
Il contenitore serve solo a non avere Node sul Mac. Per lavorare con il debugger dell'editor:

1. in `infra/.env`: `NV_API_UPSTREAM=host.docker.internal:3002`;
2. `tools/stack up` (**senza** `--backend`): resta solo nginx;
3. `npm run dev:backend` sul Mac, in ascolto su `3002`.

nginx risolve l'origine **a ogni richiesta**: parte e resta sano anche quando non risponde nessuno, e in quel caso `/api/` restituisce `503` come `application/problem+json` con `code: "backend_unavailable"` — la stessa forma che legge il middleware degli errori di `api-client`, mai una pagina HTML. Lo stesso vale per `429` e `413`.

## Segreti
- `infra/.env` è **generato**, modo 600, ignorato da git: non si committa, non si stampa, non si incolla in un rapporto. `infra/.env.example` è il modello tracciato e non contiene valori.
- Le **credenziali di root di Mongo non stanno in questo repository e non si leggono da nessun file**, nemmeno da quello di un altro progetto: `tools/stack mongo-init` le chiede al terminale (la password senza eco) e le passa nell'ambiente del `docker exec`, mai su una riga di comando, mai in un file, mai nei log. Senza terminale il comando fallisce invece di cercarle altrove. La password di `nutrevo_app` sta **solo** in `infra/.env`.
- La chiave AI sta in `infra/.env` o in `infra/secrets/`. **Senza chiave il progetto funziona**: `NUTREVO_AI_PROVIDER=fake`.
- Immagini con **tag esatto** (`nginx:1.30.8-alpine`, `node:24.16.0-alpine`), mai `latest`: aggiornarle è una decisione dell'utente. Nessun container monta il socket di Docker; solo nginx pubblica su `0.0.0.0`.

## Nx
`typecheck`, `lint`, `test:unit` e `build` passano da `nx run-many`: la cache sta in `.nx/` (ignorata) e rilanciarli senza cambiamenti costa zero. Quando un risultato sembra vecchio, `npx nx reset` svuota la cache. In CI (`.github/workflows/ci.yml`) il lavoro si restringe con `nx affected`; `.nx/` non si committa e non si monta dentro un container.

`tools/tsc7` è un workspace minimo (`@nutrevo/tsc7`): esiste solo per il suo `bin`, non ha sorgenti né bersagli Nx, e compare nella lista dei progetti senza mai entrare in un `run-many`.

## TypeScript: due compilatori, un comando
Il progetto compila con **TypeScript 7** (il compilatore nativo in Go) ma tiene installato **TypeScript 6** per gli strumenti.

| Dipendenza in `package.json` di radice | Versione | A cosa serve |
|---|---|---|
| `typescript` | `6.0.3` | l'API JavaScript e i tipi: `@rtk-query/codegen-openapi`, `tsserver` dell'editor |
| `typescript-native` (alias di `typescript@7.0.2`) | `7.0.2` | il compilatore vero: `typecheck` ed emissione |

Il pacchetto 7 non ha API JavaScript né campo `types`: tutto ciò che fa `require("typescript")` ha bisogno della 6. Entrambi dichiarano il binario `tsc`, quindi **`npx tsc` non è affidabile**: chi vince `node_modules/.bin/tsc` dipende dall'ordine d'installazione.

Si usa sempre **`nutrevo-tsc`** (`tools/tsc7/tsc7.mjs`, collegato in `node_modules/.bin/`): risolve il compilatore 7 a partire dalla radice del repository, non dalla cartella corrente, e propaga argomenti e codice d'uscita. È quello che chiamano i `typecheck` dei pacchetti, `build:dist` di `contracts` e `build` di `backend`. Mai scrivere `tsc` in uno script di `package.json`.

Conseguenza accettata: il typecheck legge le `lib` della 7, il `tsserver` dell'editor quelle della 6. Se mai producesse un errore concreto, si riporta invece di aggirarlo.

## Errori tipici
| Sintomo | Causa | Rimedio |
|---|---|---|
| `up` dice che `casita-mongodb` non è acceso o non è sano | il Mongo condiviso è giù | lo riaccende l'**utente** (compose in `~/git/runecat/infra/`), poi di nuovo `tools/stack up` |
| `up` dice di lanciare `mongo-init` | l'utente `nutrevo_app` non esiste o la password di `infra/.env` non è la sua | `tools/stack mongo-init` in un terminale |
| il driver fallisce con `Server selection timed out` e nomina `mongo:27017` | manca `directConnection=true` nell'URI | rimetterlo: il replica set annuncia il nome interno |
| `/api/` risponde `503 backend_unavailable` | nessuno ascolta sull'origine | `tools/stack up --backend`, oppure `npm run dev:backend` con `NV_API_UPSTREAM=host.docker.internal:3002` |
| `localhost:8445` risponde `404` | manca la build del web | `npm run build -w @nutrevo/web` |
| `la porta 8445 è occupata` | un altro processo o un altro progetto | cambiare `NV_WEB_PORT`, **non** fermare container altrui |
| `mongosh` fallisce con `Authentication failed` | `infra/.env` rigenerato dopo la creazione dell'utente | cancellare l'utente `nutrevo_app` di `db_nutrevo` a mano e rifare `mongo-init`: lo script non cambia mai una password |
| `esiste già un container nutrevo-nginx di un altro progetto` | nome occupato fuori da `nutrevo-dev` | risolverlo a mano: lo script si rifiuta di toccare ciò che non è suo |
| modifiche al template nginx senza effetto | i template si rendono all'avvio | `tools/stack down && tools/stack up` |

## L'app mobile non è più Expo Go

Dal 17 dicembre 2026 il mobile è una **build di sviluppo**: `expo prebuild` genera i progetti nativi e
qualunque libreria nativa è installabile. I moduli Expo restano — non è un eject — ma **il QR code di Expo
Go non vale più**, e serve l'SDK Android sulla macchina.

`android/` **non è committato**: la verità sta in `app.json` e nei plugin, e il progetto nativo si
rigenera. Non modificarlo a mano, perché la prossima rigenerazione cancella quelle modifiche in silenzio.
iOS non è configurato, per scelta: su questa macchina non c'è Xcode.

**Tutto il resto, compresi i comandi e cosa installare, sta in [`docs/tech/ANDROID.md`](../../../docs/tech/ANDROID.md).**
Leggilo prima di toccare qualunque cosa del mobile; qui non è duplicato apposta, perché una procedura
scritta in due posti diverge.

## Prima di dire «fatto»
`tools/stack up` che arriva sano, `tools/stack status` verde, `curl -s localhost:8445/api/health` che risponde (o il `503 problem+json` quando il backend è spento di proposito), e `docker ps` che mostra `casita-mongodb` e i container degli altri progetti **ancora in piedi e intatti**.
