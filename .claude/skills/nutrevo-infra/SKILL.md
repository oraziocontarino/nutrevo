---
name: nutrevo-infra
description: Usa in Nutrevo quando tocchi infra/ (compose, nginx, Mongo), tools/stack, le variabili d'ambiente, le porte, i segreti, la cache Nx o la pipeline di CI, e quando lo stack locale non parte o /api/ risponde 503. Dice che Mongo e la sua rete docker sono di ../runecat e come ci si attacca da ospite senza toccarlo, quali porte appartengono a nutrevo (nginx 8445, backend 127.0.0.1:3002) e quali a runecat e a trip-planner, come si creano utente e collection con il prefisso nv_, come si aggiunge una collection, i comandi di tools/stack (up, mongo-init, status, logs, down, reset --yes), come si fa girare il backend sul Mac invece che nel contenitore con NV_API_UPSTREAM, e le regole su segreti e versioni delle immagini.
---

# Nutrevo — infrastruttura locale

Nutrevo **non ha un database suo**: è ospite dell'istanza MongoDB di `../runecat`. Ha un nginx suo e un progetto compose dedicato, `nutrevo-dev`.

**Regola prima di tutte: non si modifica nulla di `../runecat` né di `../trip-planner`.** Nessun comando di qui avvia, ferma, riavvia o cancella un loro container, volume, rete o database. L'unica cosa che facciamo laggiù è *leggere* il `.env` di runecat e lanciare `mongosh` dentro il suo container.

## La mappa
| Percorso | Cos'è |
|---|---|
| `infra/compose.yaml` | progetto `nutrevo-dev`: `nginx` e, dietro il profilo `backend`, l'API in watch |
| `infra/.env.example` | il modello tracciato, **senza valori segreti** |
| `infra/.env` | generato da `tools/stack up`, modo 600, **ignorato da git** |
| `infra/mongo/init/10_app_user.js` | utente `nutrevo_app` e collection `nv_`; idempotente |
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
| `27017`, `8080`, `5005` | runecat (Mongo, servizio, debug) — **mai**. `3001` è di trip-planner |

## Ospite su Mongo
- Istanza `runecat-mongo` (`mongo:8.0.38`, replica set `rs0`, autenticazione attiva). Dentro la rete compose `runecat-dev_default` il nodo si chiama `mongo:27017`; `infra/compose.yaml` dichiara quella rete **esterna**, così `up` e `down` ci si attaccano senza crearla né rimuoverla.
- Database **solo** `nutrevo_dev` e `nutrevo_test`. Utente **solo** `nutrevo_app`, `readWrite` su quei due e su nient'altro.
- **Ogni collection ha il prefisso `nv_`.** È la riga che separa i nostri dati da quelli di runecat e di trip-planner, ed è controllata due volte: in `tools/stack` e dentro Mongo.
- Il container `nginx` resta fuori dalla rete di runecat: lì dentro l'alias `nginx` è già di `runecat-nginx`, e compose registra sempre il nome del servizio come alias. Solo il `backend` si attacca a quella rete, perché solo lui parla con Mongo.

### Aggiungere una collection
1. il nome, con prefisso `nv_`, in `backend/src/repositories/collections.ts` (è l'unico posto dove si scrive);
2. lo stesso nome nell'elenco `collections` di `infra/mongo/init/10_app_user.js`;
3. gli indici in `backend/src/plugins/mongo.ts`, creati all'avvio e idempotenti;
4. `tools/stack mongo-init`: crea solo ciò che manca, non cambia mai una password.

Una collection senza prefisso `nv_` non viene creata, non viene cancellata da `reset` e **non deve esistere**.

## `tools/stack`
| Comando | Cosa fa | Esempio |
|---|---|---|
| `up [--backend]` | genera `infra/.env` se manca (segreti casuali, modo 600), verifica che `runecat-mongo` sia sano, lancia `mongo-init`, accende e aspetta che sia sano | `tools/stack up --backend` |
| `mongo-init` | utente, ruoli e collection `nv_` dentro `runecat-mongo` | `tools/stack mongo-init` |
| `status` | stato e salute dei container, sonda del backend, `/api/health` via nginx | `tools/stack status` |
| `logs [backend\|nginx]` | i log, in coda | `tools/stack logs nginx --tail 50 -f` |
| `down` | ferma e rimuove **solo** i container di `nutrevo-dev`; i dati restano | `tools/stack down` |
| `reset --yes` | cancella **solo** le collection `nv_` dei database `nutrevo_*` e rimuove i container; senza `--yes` elenca e non tocca nulla | `tools/stack reset` |
| `help` | la docstring d'uso | `tools/stack help` |

Uscite: `0` tutto bene, `1` il comando è andato ma ha trovato un problema, `2` errore d'uso o d'ambiente. Se `runecat-mongo` non c'è o non è sano, `up` si ferma e dice di lanciare `../runecat/tools/stack up`: non prova ad accenderlo.

## Il backend sul Mac invece che nel contenitore
Il contenitore serve solo a non avere Node sul Mac. Per lavorare con il debugger dell'editor:

1. in `infra/.env`: `NV_API_UPSTREAM=host.docker.internal:3002`;
2. `tools/stack up` (**senza** `--backend`): resta solo nginx;
3. `npm run dev:backend` sul Mac, in ascolto su `3002`.

nginx risolve l'origine **a ogni richiesta**: parte e resta sano anche quando non risponde nessuno, e in quel caso `/api/` restituisce `503` come `application/problem+json` con `code: "backend_unavailable"` — la stessa forma che legge il middleware degli errori di `api-client`, mai una pagina HTML. Lo stesso vale per `429` e `413`.

## Segreti
- `infra/.env` è **generato**, modo 600, ignorato da git: non si committa, non si stampa, non si incolla in un rapporto. `infra/.env.example` è il modello tracciato e non contiene valori.
- Le **credenziali di root di Mongo sono di runecat**: `tools/stack` le legge dal suo `.env` (percorso in `NV_RUNECAT_ENV`, per difetto `../runecat/infra/.env`) e le passa nell'ambiente del `docker exec`, mai su una riga di comando, mai in un file di questo repository, mai nei log.
- La chiave AI sta in `infra/.env` o in `infra/secrets/`. **Senza chiave il progetto funziona**: `NUTREVO_AI_PROVIDER=fake`.
- Immagini con **tag esatto** (`nginx:1.30.8-alpine`, `node:24.16.0-alpine`), mai `latest`: aggiornarle è una decisione dell'utente. Nessun container monta il socket di Docker; solo nginx pubblica su `0.0.0.0`.

## Nx
`typecheck`, `lint`, `test:unit` e `build` passano da `nx run-many`: la cache sta in `.nx/` (ignorata) e rilanciarli senza cambiamenti costa zero. Quando un risultato sembra vecchio, `npx nx reset` svuota la cache. In CI (`.github/workflows/ci.yml`) il lavoro si restringe con `nx affected`; `.nx/` non si committa e non si monta dentro un container.

## Errori tipici
| Sintomo | Causa | Rimedio |
|---|---|---|
| `up` esce con `lo stack di runecat non è acceso` | `runecat-mongo` fermo o rete assente | `../runecat/tools/stack up`, poi di nuovo `tools/stack up` |
| `/api/` risponde `503 backend_unavailable` | nessuno ascolta sull'origine | `tools/stack up --backend`, oppure `npm run dev:backend` con `NV_API_UPSTREAM=host.docker.internal:3002` |
| `localhost:8445` risponde `404` | manca la build del web | `npm run build -w @nutrevo/web` |
| `la porta 8445 è occupata` | un altro processo o un altro progetto | cambiare `NV_WEB_PORT`, **non** fermare container altrui |
| `mongosh` fallisce con `Authentication failed` | `infra/.env` rigenerato dopo la creazione dell'utente | cancellare l'utente `nutrevo_app` a mano e rifare `mongo-init`: lo script non cambia mai una password |
| `esiste già un container nutrevo-nginx di un altro progetto` | nome occupato fuori da `nutrevo-dev` | risolverlo a mano: lo script si rifiuta di toccare ciò che non è suo |
| modifiche al template nginx senza effetto | i template si rendono all'avvio | `tools/stack down && tools/stack up` |

## Prima di dire «fatto»
`tools/stack up` che arriva sano, `tools/stack status` verde, `curl -s localhost:8445/api/health` che risponde (o il `503 problem+json` quando il backend è spento di proposito), e `docker ps` che mostra i container di runecat e di trip-planner **ancora in piedi e intatti**.
