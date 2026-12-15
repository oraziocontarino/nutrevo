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
| Web            | Cinque destinazioni più il pannello di amministrazione. 39 test di unità, **22 percorsi end-to-end** Playwright con API finte                                |
| Mobile         | Expo, stessi hook, una sola copia di React nel monorepo. Nessun test di unità proprio                                                                        |
| Infra          | `infra/compose.yaml` (nginx 8445, backend 127.0.0.1:3002), `tools/stack`, Mongo condiviso `db_nutrevo`                                                       |
| Documentazione | `README.md`, `CLAUDE.md`, `docs/tech/API.md`, undici skill in `.claude/skills/`                                                                              |

**Totale:** 722 test di unità verdi su 7 progetti, 22 percorsi end-to-end, `npm run contracts:check` verde.

## Aperto

- **Lo stack non è mai stato acceso e il seed non è mai stato eseguito.** `tools/stack mongo-init`
  chiede le credenziali di root di Mongo al terminale: le darà l'utente.
- **La licenza AI non è stata comprata**, quindi `httpAiProvider` non è mai stato provato contro un
  servizio vero. Tutto quello che è verde oggi gira sul fornitore finto.
- **L'app mobile non ha test di unità propri.** È una scelta: le schermate sono sottili per
  costruzione, perché la logica vive in `@nutrevo/business-logic` (70 test) e nei contratti (242).
  Aggiungere ora uno stack di test per React Native costerebbe molto per coprire poco.
- **Il tema su mobile segue solo quello di sistema**, mentre il web ha l'interruttore.
- **Non c'è deploy**, e non è previsto in questa forma: esiste solo lo stack locale.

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
