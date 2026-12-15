# Nutrevo — stato tecnico

Aggiornato il 2026-12-15. Numeri verificati con `npm run verify` sui progetti indicati.

## Oggi, per area

| Area           | Stato                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Impianto       | Monorepo npm workspaces + Nx, 9 progetti. Node 24.16.0. TypeScript 7.0.2 via `nutrevo-tsc`, 6.0.3 per gli strumenti. CI su typecheck/lint/contracts/unit     |
| Contratti      | Sorgente di verità in Zod, **26 operazioni** in `contracts/openapi.json`. Motore di punteggio sui sette criteri qui dentro. 242 test                         |
| Backend        | Fastify + MongoDB completo: rotte, repository `nv_`, lookup, fornitore AI (`fake` e `http`), proposte di modifica e approvazione, seed idempotente. 157 test |
| api-client     | RTK Query generato dal codegen, `enhanceEndpoints`, rinnovo di sessione, middleware degli errori con whitelist. 57 test                                      |
| business-logic | Hook condivisi web/mobile, nessun JSX. 70 test                                                                                                               |
| design-system  | Token più `web/` (react-aria-components) e `mobile/`, nomi in parità. 132 test                                                                               |
| i18n           | Dizionario italiano completo, chiavi dai contratti. 25 test                                                                                                  |
| Web            | Cinque destinazioni più il pannello di amministrazione. Nessun test di unità proprio: lo coprono **23 percorsi end-to-end** Playwright con API finte                                |
| Mobile         | Expo, stessi hook, una sola copia di React nel monorepo. Nessun test di unità proprio                                                                        |
| Infra          | `infra/compose.yaml` (nginx 8445, backend 127.0.0.1:3002), `tools/stack`, Mongo condiviso `db_nutrevo`                                                       |
| Documentazione | `README.md`, `CLAUDE.md`, `docs/tech/API.md`, undici skill in `.claude/skills/`                                                                              |

**Totale:** 702 test di unità verdi su sei progetti (contracts 242, backend 174, design-system 132,
business-logic 72, api-client 57, i18n 25), 23 percorsi end-to-end, `npm run verify` verde per intero.

## Aperto

- **Il primo account lo crea una persona.** `npm run user:create` è interattivo per costruzione e
  serve un terminale: finché non lo si lancia con ruolo `admin`, il pannello di amministrazione non
  ha nessuno che possa entrarci.
- **La licenza AI non è stata comprata**, quindi `httpAiProvider` non è mai stato provato contro un
  servizio vero. Tutto quello che è verde oggi gira sul fornitore finto.
- **L'app mobile non ha test di unità propri.** È una scelta: le schermate sono sottili per
  costruzione, perché la logica vive in `@nutrevo/business-logic` (72 test) e nei contratti (242).
  Aggiungere ora uno stack di test per React Native costerebbe molto per coprire poco.
- **Il tema su mobile segue solo quello di sistema**, mentre il web ha l'interruttore.
- **Sei vulnerabilità moderate, tutte nella catena Expo/React Native** (`css-what` e `css-select`
  via `react-native-svg`, `minimatch` e `@expo/fingerprint` via `expo`). Nessuna è raggiungibile
  qui: chiedono selettori CSS o glob scelti da un attaccante, e noi non ne accettiamo da nessuno.
  **Non sono state toccate**: l'unica correzione che npm propone è una retrocessione maggiore —
  Expo 52 al posto di SDK 58, react-native-svg 10 al posto della versione in uso — cioè un passo
  indietro di anni per chiudere un rischio che non corriamo. Un cambio maggiore è una decisione,
  non una riparazione automatica.
- **Non c'è deploy**, e non è previsto in questa forma: esiste solo lo stack locale.

### L'anello di verifica, che mentiva anche lui

Chiusi tre difetti del controllo, non del prodotto — e un verde che mente è peggio di un rosso:

- **`contracts:check` confondeva due cose diverse.** Finiva con `git diff --exit-code`, quindi
  provava che l'albero è pulito invece che il generato è allineato al sorgente: chi cambiava un
  contratto e rigenerava correttamente trovava `verify` rosso finché non committava, cioè la regola
  «prima verde, poi commit» era circolare. Ora `tools/checkGenerated.mjs` confronta i byte del
  generato con sé stesso, **ripristina l'albero** (un controllo non muta ciò che controlla) e nomina
  i file disallineati. Visto fallire e tornare verde in entrambi i versi.
- **Due `test:unit` festeggiavano sul nulla.** Via il target da web e mobile, che hanno zero file di
  test, e via `--passWithNoTests` dagli altri sei: ora cancellare l'ultimo test di un pacchetto lo
  fa diventare rosso.
- **Due comandi, due lingue.** `user:create` parlava italiano e `seed` inglese; l'uscita di uno
  strumento da riga di comando sta col codice, quindi inglese.

### L'accensione, e i tre difetti che solo lei poteva trovare

Lo stack è stato acceso per la prima volta: `db_nutrevo` creato con `mongo-init`, 16 indici dal
boot, catalogo seminato (10 prodotti, 10 valutazioni, 6 additivi), nginx 8445 e backend 3002
`healthy`, catalogo, classifiche, alternative e valutazioni serviti attraverso il gateway, errori
in RFC 9457 con `traceId`. Tre difetti sono usciti, nessuno dei quali visibile ai 744 test:

- **`npm run seed` non faceva niente e usciva 0.** `backend/src/scripts/seed.ts` era una libreria
  senza punto d'ingresso. Nuovo `runSeed.ts` con connessione, indici, riepilogo e uscita 1 sugli
  errori; `seed.ts` resta libreria; `runSeed.test.ts` prova il **comando**, non solo i dati. Il
  README indicava proprio il percorso che non eseguiva nulla.
- **La classifica mentiva.** `discoveryService` inventava `category.species` con
  `query.species ?? items[0]?.product.species ?? "dog"`, e il collegamento perdeva la specie per
  strada: si apriva «Gatto, 2 prodotti» e comparivano 7 voci in maggioranza di cani. Ora una
  classifica è la coppia (categoria, specie) da cima a fondo — `species` obbligatorio in
  `getRanking`, la specie nell'URL web e nei parametri mobile, più un percorso end-to-end che apre
  la riga e conta le voci (visto fallire prima di essere accettato).
- **Nessun utente poteva esistere.** `users.insert` lo chiamava solo l'aiutante dei test: niente
  registrazione, niente account nel seed, quindi pannello di amministrazione irraggiungibile.
  Nuovo `npm run user:create` interattivo (eco spenta, validazione dai contratti, hash scrypt,
  uscita 2 senza terminale); `upsertByEmail` rinominato `ensureByEmail` perché era un get-or-create
  travestito, e nuovo `upsertCredentialsByEmail` che riscrive le credenziali lasciando `createdAt`.

## Storico

Un commit per tappa, dal primo all'ultimo.

| Commit                                                        | Cosa ha portato                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| impianto del monorepo, contratti e infrastruttura             | Workspaces + Nx, TypeScript ultra strict, lint che impone le regole, CI, `infra/` e `tools/stack` |
| design system, client RTK Query e TypeScript 7                | Token e componenti web/mobile, client dal codegen, `nutrevo-tsc`                                  |
| backend completo, app web e logica condivisa                  | Fastify + MongoDB, motore di punteggio, hook condivisi, app web                                   |
| suite end-to-end e due difetti che solo lei poteva trovare    | Playwright con API finte, 22 percorsi                                                             |
| app mobile, una sola copia di React e il dizionario condiviso | Expo, `overrides` su React, `@nutrevo/i18n`                                                       |
| README e chiusura della documentazione                        | Questo file e `README.md`                                                                         |
| Biome al posto di ESLint e Prettier, e Nx Console                | `biome.jsonc` con 14 regole di architettura, target `lint`/`format` per progetto, `seed`         |
