# Nutrevo — stato tecnico

Aggiornato il 2026-12-20. Numeri verificati con `npm run verify` sui progetti indicati.

## Oggi, per area

| Area           | Stato                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Impianto       | Monorepo npm workspaces + Nx, 9 progetti. Node 24.16.0. TypeScript 7.0.2 via `nutrevo-tsc`, 6.0.3 per gli strumenti. CI su typecheck/lint/contracts/unit                   |
| Contratti      | Sorgente di verità in Zod, **33 operazioni** in `contracts/openapi.json`. Motore di punteggio sui sette criteri qui dentro. Filtri del catalogo e giro di accesso. 440 test |
| Backend        | Fastify + MongoDB + Redis: catalogo con filtri nella query, **catena a sei gradini** per risolvere un codice a barre, tre fornitori AI (`none` predefinito, `fake`, `http`), proposte e approvazione, **sette rotte di accesso** (registrazione, password, OAuth), limiti sui tentativi. 525 test |
| api-client     | RTK Query generato dal codegen, `enhanceEndpoints`, rinnovo di sessione, middleware degli errori con whitelist. 81 test                                                   |
| business-logic | Hook condivisi web/mobile, nessun JSX: filtri serializzabili, form di accesso, specie suggerita, **lettura del fronte a spazzata** (bucket, banda, unione: `SCAN-SWEEP.md`). 360 test                                                                 |
| design-system  | Token più `web/` (react-aria-components) e `mobile/`, nomi in parità. `AppBar`, `Drawer`, `Sheet`, `TabBar`, `Menu`, `Icon`, `FilterChip`, `ChipGroup`, `BarcodeScanner` con la **guida animata a rotazione**, `TabBar` a slot dispari. 199 test          |
| i18n           | Dizionario italiano unico per web e mobile, chiavi dai contratti. 118 test                                                                                                |
| Web            | Guscio responsive su tre soglie, **cinque destinazioni** con «Scansiona» al centro, Profilo in barra, area privata completa. Nessun test di unità proprio: lo coprono **99 percorsi end-to-end** Playwright con API finte, con gli 11 di scansione provati anche su webkit (110 test) |
| Mobile         | Expo **con build di sviluppo** (`expo-dev-client` + `prebuild`, solo Android; `android/` generato e non committato), stessi hook e stessa architettura dell'informazione. Nessun test di unità proprio |
| Infra          | `infra/compose.yaml` (nginx **8445 in TLS**, backend 127.0.0.1:3002, **redis 127.0.0.1:6379**), `tools/stack`, Mongo condiviso `db_nutrevo`                                                        |
| Documentazione | `README.md`, `CLAUDE.md`, `docs/tech/API.md`, `docs/tech/ANDROID.md`, undici skill in `.claude/skills/`                                                                                          |

**Totale:** 1723 test di unità verdi su sei progetti (contracts 440, backend 525, design-system 199,
business-logic 360, api-client 81, i18n 118), 99 percorsi end-to-end (110 con webkit), `npm run verify`
verde per intero.
Il deploy è stato riacceso e risonato: guscio, catalogo, classifiche, filtri, registrazione, limiti sui
tentativi, revoca delle sessioni e giro OAuth completo rispondono come devono.

## Aperto

- **Il primo amministratore lo crea una persona.** Chiunque può ora registrarsi dall'app, ma il
  ruolo `admin` no: `npm run user:create` è interattivo per costruzione e serve un terminale.
  Finché non lo si lancia, il pannello di amministrazione non ha nessuno che possa entrarci.
- **Le chiavi di Google e Apple non ci sono**, quindi il giro di accesso con un fornitore gira sul
  **fornitore finto**: cammina per intero, non ha mai parlato con un servizio vero. Apple in più
  vuole un `client_secret` che è un JWT ES256 firmato con una chiave `.p8`, non una stringa fissa:
  la configurazione è pronta, la chiave manca.
- **Non c'è un servizio di posta.** «Password dimenticata» genera un token valido e non lo consegna
  a nessuno. Per camminare il percorso in locale c'è `NUTREVO_PASSWORD_RESET_DELIVERY=console`, che
  scrive il collegamento sul terminale del backend: spenta di default, e **l'avvio fallisce** se la
  si lascia accesa con `NODE_ENV=production`. È una deroga voluta alla regola «nessun token nei
  log», e non può sopravvivere al passaggio in produzione.
- **Sul telefono mancano reimpostazione password e accesso con Google/Apple.** Servono uno schema
  URL registrato, configurazione nativa su iOS e Android e due dipendenze nuove: è una decisione da
  prendere, non un lavoro da fare di nascosto. In «Profilo» due righe dicono «dal sito».
- **Il certificato del gateway è autofirmato.** Serve perché senza contesto sicuro il browser non
  concede la fotocamera; al primo accesso da un telefono va accettata l'eccezione, una volta sola
  (dura 397 giorni, il massimo che iOS accetta, e si rigenera solo se manca, scade o non copre più
  l'indirizzo).
- **La licenza AI non è stata comprata**, quindi `httpAiProvider` non è mai stato provato contro un
  servizio vero. Tutto quello che è verde oggi gira sul fornitore finto.
- **L'app mobile non ha test di unità propri.** È una scelta: le schermate sono sottili per
  costruzione, perché la logica vive in `@nutrevo/business-logic` (360 test) e nei contratti (440).
  Aggiungere ora uno stack di test per React Native costerebbe molto per coprire poco.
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

### Il menù, i filtri, la fotocamera e l'area privata

Quattro cose segnalate dall'utente, e nessuna era una rifinitura.

- **Il menù responsive era brutto per un motivo strutturale.** Sotto i 52rem la barra laterale da
  desktop diventava una fila di link a capo: otto voci indifferenziate, nessuna gerarchia, bersagli
  piccoli. Ora il guscio ha **tre forme** — barra in basso più `Drawer` sotto i 48rem, rail stretto
  fino a 64rem, barra laterale piena sopra — e le destinazioni sono cinque ripensate: **Cerca,
  Classifiche, Scansiona** (centrale e in evidenza), **I miei prodotti** (cronologia e preferiti,
  che erano la stessa domanda in due posti) e **Profilo**. «Alternative» è uscita dalla navigazione
  perché senza un prodotto quella pagina è vuota per definizione.
- **I filtri non esistevano.** Il prodotto porta ora i `targets`, le dichiarazioni che un'etichetta
  fa davvero (sterilizzato, controllo del peso, digestione sensibile, boli di pelo, vive in casa,
  ipoallergenico, articolazioni), e il catalogo si filtra su quelle più specie, formato, età e
  categoria. Lo stato sta **nell'URL** sul web e nei parametri di rotta sul mobile, serializzato
  dallo stesso modulo puro: un filtro che non si può mandare a un amico con un link non è un filtro.
- **La fotocamera non si apriva, e non era il componente.** `getUserMedia` esiste **solo in un
  contesto sicuro**: dal telefono su `http://<ip>:8445` il browser non espone nemmeno
  `navigator.mediaDevices`, e il `TypeError` che ne usciva finiva nel ramo generico «la fotocamera
  non ha funzionato». Il gateway ora parla **TLS** sulla stessa porta, con un 497 che corregge da
  solo i collegamenti vecchi. Nello stesso componente sono emersi altri tre difetti che si sarebbero
  visti comunque: nessuna chiamata a `video.play()`, il video `display: none` **proprio nell'istante**
  in cui gli si assegna lo stream (iOS non avvia un video non visualizzato), e `muted` da mettere
  via `ref` prima di `srcObject`. Chi resta in `http` legge ora una frase che dice **cosa fare**, e
  il caricamento di una foto continua a funzionare.
- **«La cronologia dice che non sono loggato» era un difetto di disegno.** La guardia sbatteva chi
  non era autenticato su `/accesso` facendogli perdere il posto. La correzione di allora fu che **una
  schermata privata contiene l'invito ad accedere** — superata poi dall'ondata successiva, che toglie
  da ospite la voce stessa (vedi più sotto): si legga questa riga come cronaca, non come la regola
  vigente. Attorno è
  nato il giro completo: registrazione, password dimenticata, reimpostazione, cambio password e
  accesso con Google e Apple — con un fornitore finto che permette di camminarlo tutto senza chiavi.

Tre regole di sicurezza sono state scritte una volta e provate rompendole: «password dimenticata»
risponde **202 sempre**, anche per un indirizzo che non esiste **e anche sotto limite** (il contatore
sta sull'indirizzo chiesto e ciò che si ferma è l'invio, non la risposta: altrimenti bastavano sei
tentativi per sapere chi è registrato); il token di reimpostazione è **monouso** e non si scrive mai
in chiaro; cambiare la password **revoca tutte le altre sessioni**, perché chi lo fa teme spesso che
qualcun altro sia dentro.

E un difetto che nessun test avrebbe potuto vedere, trovato da un agente che leggeva il proprio
lavoro: **`infra/compose.yaml` non inoltrava al contenitore le tre variabili nuove**, quindi il
backend ignorava `infra/.env` e la consegna del reset sarebbe sembrata rotta.

### La seconda accensione, e i tre difetti che solo lei poteva mostrare

`npm run verify` usciva 0 **e il catalogo del deploy rispondeva 500**. Tre difetti, nessuno visibile
ai 48 percorsi end-to-end né agli 867 test di unità di allora.

- **Il campo obbligatorio che fa cadere tutto ciò che è già scritto.** `ProductSchema` ha guadagnato
  `targets` obbligatorio, e il repository convalida **ogni documento letto** con lo schema del
  contratto: i dieci prodotti scritti prima non lo superavano, quindi `/api/products` e ogni rotta
  che incorpora un prodotto rispondevano 500. Nessun test poteva vederlo, perché **nessun test
  scrive un documento nella forma vecchia**: i costruttori dei test e del seed erano stati
  aggiornati insieme allo schema. La correzione non sta nei dati: **la forma salvata e la forma
  promessa non sono la stessa cosa**, e il repository è il posto che le traduce — `targets` assente
  significa «nessuna dichiarazione registrata», cioè `[]`. La regola è scritta accanto a
  `parseStored`, perché il prossimo campo obbligatorio arriverà. Il test nuovo inserisce a mano un
  documento nella forma vecchia, senza passare dai costruttori: visto fallire prima di essere
  accettato. Ogni collection è stata ispezionata contro lo schema con cui viene letta, non solo
  quella sospetta.
- **Un indirizzo che un browser non può seguire.** `authorizationUrl` dell'avvio OAuth era costruito
  sull'indirizzo di **ascolto** del processo — `http://0.0.0.0:3002` — cioè dove il backend sente,
  non dove un browser può arrivare: da una pagina in https il salto viene bloccato come contenuto
  misto, `0.0.0.0` non è un indirizzo a cui ci si collega, e la porta 3002 è pubblicata solo sul
  loopback del Mac. Dal telefono «Accedi con Google» non faceva niente. Ora l'origine si ricava
  dalla richiesta, con `NUTREVO_PUBLIC_URL` per chi non vuole dipendere da un'intestazione.
- **Un redirect aperto.** L'elenco vuoto di `redirectUri` ammessi significava «qualunque indirizzo»,
  ed era vuoto sul deploy: chiunque poteva farsi recapitare un codice di autorizzazione su una
  pagina a scelta. Vuoto ora significa «la stessa origine pubblica della richiesta».

E, della stessa famiglia del difetto di `compose.yaml` della prima accensione: **nove variabili che
il backend legge non arrivavano al contenitore**, chiavi di Google e Apple comprese. Si configuravano
in `infra/.env` e non succedeva niente — e due commenti di `.env.example` descrivevano il
comportamento appena corretto, cioè mentivano.

### Da ospite una porta che non si apre non si disegna

L'utente ha chiesto di togliere le chiamate all'azione che dicono «devi fare la login» e di mettere al
loro posto una voce di menù per accedere e registrarsi. La richiesta sembra di superficie e non lo è:
rovescia una regola che questo progetto aveva scritto apposta — «una schermata privata **contiene**
l'invito ad accedere, non rimbalza su `/accesso`» — e il rovesciamento è corretto. Quella regola
difendeva chi *cliccava una voce visibile*; tolte le voci, difendeva un caso che non esiste più.

Le destinazioni restano **cinque in entrambi gli stati**, e una sola cambia: da ospite «I miei prodotti»
non c'è e al suo posto, quarta, sta «Accedi». Il numero dispari non è estetica — è la ragione per cui
«Scansiona» può stare in mezzo, dov'è il pollice: scendere a quattro l'avrebbe spostata di lato, e la
barra avrebbe perso la cosa che fa meglio.

Quattro cose che gli agenti hanno deciso meglio di come le avevo chieste, e che vale la pena ricordare:

- **Registrare non è disegnare.** Su mobile le cinque `Tab.Screen` restano registrate tutte e cambia solo
  ciò che la barra disegna: cambiare l'elenco delle schermate di un navigator a sessione aperta rimonta
  l'albero e fa perdere la pila. È un difetto che si vede usando l'app, mai in un typecheck.
- **Lo slot in attesa è un vuoto che tiene la larghezza.** Finché la sessione memorizzata si rilegge non
  si sa quale dei due elenchi è vero; disegnare un'etichetta e cambiarla un frame dopo non è solo
  sfarfallio, uno screen reader la **legge**.
- **Si prova la regola, non la frase.** I due test che garantiscono l'assenza dell'invito nella scheda
  prodotto non cercano più una frase precisa — cercano che dentro `<main>` non ci sia **nessun** modo di
  arrivare all'accesso. Un invito riscritto con altre parole sarebbe passato sotto la versione
  precedente, ed è esattamente come un difetto torna in produzione.
- **Una proprietà che non fa niente è peggio di una mancante.** La `label` di `Menu` finiva in
  `aria-label`, ma `MenuTrigger` di react-aria passa anche un `aria-labelledby` che punta all'innesco, e
  vince quello. Misurato, non dedotto: il test «è nominato dal controllo che l'ha aperto» passava *anche*
  con `label` presente. La proprietà è stata **tolta**, non fatta funzionare: il nome giusto di quel menù
  è proprio quello dell'innesco, ed è ciò che il lettore ha appena premuto.

Coda della stessa ondata: un glifo `login` speculare a `logout`, perché da ospite gli slot 4 e 5
condividevano l'icona `user` e in una barra l'icona è ciò che si riconosce prima della parola; e sette
frasi uscite dal dizionario, che nessuna schermata diceva più.

## L'account sale sull'avatar, e la fotocamera smette di chiedere il permesso due volte

Due osservazioni dell'utente sul deploy acceso, entrambe di disegno e nessuna di codice rotto.

- **L'account non è una destinazione.** Stava come quinta voce della barra, accanto alle quattro cose
  che si fanno. Ma «Profilo» non è una cosa che si fa: è chi sei, e su ogni sito si raggiunge
  dall'icona in alto a destra che apre un menù. Spostato lì — `AppBar` sul telefono, piede del rail
  sopra, `Drawer` come seconda via — e con lui «Amministrazione», che stava fra le voci secondarie del
  rail, dove non la cercava nessuno. La barra scende a quattro.
  Costo accettato e scritto: «Scansiona» era terza di cinque, cioè in mezzo, dov'è il pollice; ora è
  terza di quattro, appena a destra del centro. La vecchia regola del «conto dispari» valeva finché
  l'account occupava uno slot, e non vale più: è stata riscritta invece di essere lasciata a mentire.
  **Sul telefono il tab «Profilo» resta**, perché su un'app nativa il tab account è la convenzione e
  non c'è una barra in alto dove mettere un avatar. È l'unica divergenza voluta fra le due superfici.

- **Premere «Scansiona» è già il consenso.** Sulla pagina c'era un bottone «Accendi la fotocamera»:
  un secondo sì per una cosa a cui si era appena detto sì. Ora la fotocamera parte da sola, dentro
  l'inquadratura non c'è nessun comando, e sopra l'immagine si disegna solo il mirino — velo, finestra
  libera, quattro angoli. Letto il codice, l'inquadratura si chiude e la ricerca parte da sé con una
  riga che lo dice. Il caricamento di una foto resta, ma **solo dove la fotocamera non si può usare**:
  chi ce l'ha e funziona non lo vede mai.
  La messa a fuoco non era un difetto del componente: il flusso si chiedeva senza risoluzione, quindi
  il browser ne dava una bassa, e un codice a barre a bassa risoluzione *sembra* sfocato. Ora si chiede
  `1920×1080` come ideale e si prova `focusMode: "continuous"`, con il rifiuto ingoiato — molti browser
  non la conoscono e non deve diventare un errore visibile.

Due cose imparate, che valgono oltre questa ondata:

- **Il test che non si poteva scrivere si poteva scrivere.** Il percorso della scansione era provato
  dalla via della foto, «perché un browser headless non ha fotocamera». Ne ha una: bastano
  `--use-fake-device-for-media-stream` e `--use-fake-ui-for-media-stream`. Il percorso vero — si apre la
  pagina, la fotocamera parte, il codice si legge, arriva la scheda, **senza aver premuto niente** — ora
  è verde, e prima nessun test lo guardava.
- **Un colore sopra una fotografia non segue il tema.** Il bianco del mirino non è `textInverted`, che
  si ribalta col tema scuro mentre una fotografia no. Due letterali `#ffffff` in due implementazioni
  sono l'inizio di una deriva: sono diventati i token `onCamera` e `cameraVeil`, uguali nei due temi, e
  quell'uguaglianza *è* la dichiarazione di che cosa sono.

## Il finto smette di rispondere alle persone

Alla domanda «la ricerca via scansione cosa restituisce oggi?» la risposta onesta era: per i dieci
prodotti seminati un risultato vero, per **tutto il resto tre prodotti inventati**, sempre gli stessi,
qualunque scatola si inquadri. Il fornitore finto rispondeva anche a chi usava l'applicazione.

- **Un terzo fornitore, `none`, ed è il predefinito.** Il finto resta — è deterministico, serve ai test
  e allo sviluppo, ed è il motivo per cui il progetto gira senza spendere — ma non è più lui a parlare
  con una persona. `none` cerca e non trova: `not_found`, che nel contratto esiste già e non è un
  guasto. Predefinito perché, avviando il backend senza configurazione, il male minore è non trovare
  nulla, non inventare.
- **`rationaleSource` guadagna `engine`.** Una valutazione calcolata dal motore senza una riga scritta
  dall'AI non è né `ai` né `human`, e scrivere `"ai"` sarebbe una bugia nel database. La decisione di
  realizzazione vale più del valore in sé: l'origine è un **campo del fornitore**, non un `if` al punto
  in cui si salva. Chi salva non deve sapere chi gli ha risposto — e una valutazione `engine` a cui un
  amministratore corregge un criterio non diventa `ai` per distrazione.
- **L'attesa dice perché è lunga.** `pending` *è* il segnale che il catalogo non conosceva il prodotto,
  quindi la frase dice quello: «È la prima volta che qualcuno cerca questo prodotto». È l'unica
  risposta alla domanda che si fa chi guarda girare una rotella.
- **Le parole descrivono l'esito, non il meccanismo.** «Non siamo riusciti a trovarlo *sul web*»
  raccontava un lavoro che senza licenza non avviene, e chi legge non ha modo di accorgersene. Via
  anche le promesse: «Cerca sul web con l'AI» era un bottone che il web non apre. Due frasi per il «non
  trovato» e non una, perché il passo successivo è diverso: chi ha scritto una descrizione può
  riscriverla, a chi ha inquadrato una scatola quel consiglio non dice niente — il codice è stato letto
  bene — e l'unica strada utile è il catalogo.
- **«Scansiona» torna al centro.** Con quattro destinazioni la barra del telefono riceve in coda uno
  slot di riempimento, così gli slot restano dispari. Non è una voce: niente etichetta, niente icona,
  `aria-hidden`, fuori dal percorso di tabulazione — un tab vuoto e senza nome letto da uno screen
  reader sarebbe peggio del disallineamento che risolve. La regola sta dove si costruiscono gli slot, e
  si disfa da sé se le destinazioni tornano dispari.

Due cose imparate:

- **Un agente che si ferma vale più di un agente che improvvisa.** Il tipo che distingue «cercato
  scrivendo» da «cercato inquadrando» era dichiarato dentro il componente web, e il telefono non può
  importare da un'altra app. Il junior si è fermato e ha chiesto dove metterlo invece di ridichiararlo:
  due tipi gemelli sarebbero passati da ogni controllo e sarebbero divergiti al primo valore nuovo.
- **La staffetta fra due attese è un difetto che solo l'uso mostra.** Fra «Codice rilevato» e il
  pannello della ricerca comparivano per un istante due rotelle. Non lo vedeva nessun test, perché
  nessun test guarda quanti spinner ci sono insieme.

## Sei gradini, e il primo che risponde vince

Un codice a barre che il catalogo non conosce finiva subito a «non trovato». Ora c'è la catena che lo
risolve, costruita per **non spendere**: cache Redis, `nv_products`, Open Pet Food Facts, UPCitemdb,
ricerca più **una** chiamata al modello, memoria dei non trovati. **Cinque gradini su sei costano zero**, e
il quinto costa ~0,005 $ a prodotto.

- **Non è un agente, ed è scritto nel codice perché non lo diventi.** Un agente è un ciclo che rimanda
  l'intera conversazione al modello a ogni passo. Qui il modello compare una volta sola, e solo per
  trasformare testo sporco nello schema. Il commento in testa al file dice quanto costerebbe l'altra via,
  perché qualcuno prima o poi vorrà «lasciar decidere al modello».
- **Il gradino che cambia i conti è gratis.** Open Pet Food Facts è il gemello di Open Food Facts dedicato
  al cibo per animali. Misurato su 20 croccantini veri: **tre su quattro hanno la lista degli ingredienti**.
  Tre prodotti su quattro si censiscono senza toccare né la ricerca né il modello.
- **Una trappola che avrebbe falsato i voti in silenzio.** Il campo `nutrition_data_per` di quel database
  non vale sempre `100g`: a volte vale `1kg`, e allora i valori analitici sono **dieci volte più piccoli**.
  Un 28% di proteine sarebbe diventato 2,8%, voto rovinato, senza che niente si rompesse. Quei pannelli
  ora si scartano invece di usarli.
- **Il silenzio di una licenza non è un permesso.** I termini di UPCitemdb non vietano di conservare i
  dati: tacciono. Trattato come un no — serve solo a costruire la query, e niente di loro entra in
  `nv_products`. Barcode Lookup e Go-UPC coprono di più e sono esclusi per la ragione opposta: vietano
  esplicitamente la ridistribuzione, che è esattamente quello che fa un catalogo.

Tre cose imparate, due delle quali su noi stessi:

- **«Nessuna dipendenza» non è una virtù, «versione fissata» sì.** Per non aggiungere un pacchetto, la
  cache era nata come **341 righe che parlavano il protocollo di Redis a mano**. Codice che si possiede per
  sempre e che nessuno rivede: riconnessione, timeout, socket che muore a metà risposta. Sostituito con
  `redis@6.4.0` — e il client vero ha fatto emergere che in produzione le chiavi uscivano **`nv:nv:…`**,
  doppio prefisso, perché la guardia veniva applicata in due punti. Nei test ne passava uno solo.
- **Due pezzi simili sono più onesti di un'astrazione che li costringe.** La chiamata al modello del
  gradino 5 duplica ~60 righe dal fornitore HTTP. Non sono state unificate: identiche davvero sono 15
  righe, il resto codifica politiche opposte — uno ritenta e lancia errori distinti, l'altro non ritenta e
  risponde `null`. La funzione comune avrebbe restituito un'unione a quattro rami che entrambi
  ricollassano subito.
- **Il terzo difetto che solo l'accensione mostra, e sempre sullo stesso confine.** Il contenitore
  installava le dipendenze **una volta sola**: il pacchetto nuovo non arrivava mai nel volume, e il backend
  moriva con `ERR_MODULE_NOT_FOUND`, un errore che accusa il codice mentre il colpevole è la cache delle
  dipendenze. Ora l'installazione riparte quando cambia l'impronta di `package-lock.json` — e un secondo
  avvio senza modifiche resta a 5,8 s, perché una correzione che reinstalla sempre è un'altra specie di
  difetto. Nessuno dei 968 test poteva vederlo: vivono tutti dentro il repository, e questo sta fra il
  repository e il contenitore.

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
| navigazione responsive, filtri, fotocamera e area privata      | Guscio a tre forme, `targets` e filtri nell'URL, TLS sul gateway, registrazione/password/OAuth   |
| tre difetti che solo il deploy acceso poteva mostrare          | Confine documento/contratto, origine pubblica dell'OAuth, redirect confinato, variabili inoltrate |
| da ospite le voci private spariscono dalla navigazione         | Slot 4 «Accedi», guardie che reindirizzano e tornano, glifo `login`, `Menu` senza `label` muta    |
| account nel menù dell'avatar, fotocamera che parte da sola | Barra a quattro voci, mirino con velo e angoli, scansione automatica, token `onCamera` |
| il finto smette di rispondere alle persone | Fornitore `none` predefinito, `rationaleSource: engine`, attesa e «non trovato» che non promettono il web, slot dispari |
| la catena a sei gradini per un codice a barre | Redis, Open Pet Food Facts, UPCitemdb, ricerca + una chiamata al modello, memoria dei non trovati |
| solo cibo per animali entra in catalogo | Cancello di pagina prima della chiamata al modello, `petFoodEvidence` in `register()`, `not_found` con il suo motivo |
| i tag della forma, simmetrici per costruzione | `en:dry-dog-food` finalmente letto: `OPFF_FORM_TAGS` generato da specie × forma, con il test della simmetria |
| il modello può dire che non è mangime | `productKind` nella stessa chiamata, `species` nullabile, `PetFoodExtraction` che non si dimentica, tre strati |
| segnalazioni, ritiro e modifica di un prodotto | `ProductReport` distinta da `ReviewEdit`, `openReportCount` solo nel pannello, ritiro che ferma il gradino 2 della catena, cache invalidata dove non si può dimenticare |
| il pannello su due superfici, e le segnalazioni che lo riempiono | Regola di `CLAUDE.md` rovesciata con il suo perché, ogni decisione di moderazione in `business-logic`, voto ricalcolato nel browser prima di salvare, ritiro che dice che cosa succede |
| il pannello e la segnalazione sul telefono | Gli stessi hook montati su mobile: coda segnalazioni, correzione e ritiro (con `ConfirmDialog`), segnalazione dalla scheda; voce nel Profilo solo per l'admin, niente da ospite; manca la coda delle proposte (logica ancora nella schermata web) |
| anche le proposte di modifica sono di entrambe le superfici | Moderazione estratta in `useReviewEditDecisionForm` e in `reviewEditComparison` (pura, chiavi mai frasi), `useAdminReviewEditQueue` senza `reject`, seconda scheda nell'`AdminScreen` del telefono, regola `named_meat` in `contracts/src/domain` per tutti e sei i chiamanti |
| chi non può entrare non riceve un parere sul modulo | L'autenticazione è un marcatore `config.auth` applicato da un solo hook `onRequest`, che gira prima della validazione: 11 rotte protette su 22 rispondevano `422` invece di `401` a un anonimo. `authOrder.test.ts` enumera le protette dal documento OpenAPI e le prova con corpo e parametri sbagliati, senza stack acceso |
| la scansione finisce sempre in uno di tre modi, e la catena si legge dai log | Un guasto della ricerca AI (`ai_invalid_response`, `ai_unavailable`, estrazione illeggibile) ora è `not_found`/`no_match` e non `failed`; log di ogni gradino (3, 4, 5, off) e di ogni esito a livello `info`, URL senza query; `searchProduct` dell'`http` risponde `[]` senza chiamare il modello: su un codice vero aveva risposto con l'URL di una pagina mai letta, e un candidato inventato è peggio di nessun candidato — il metodo resta sull'interfaccia per il giorno in cui chi risponde avrà gli occhi |
| Pet Family: gli animali di famiglia, su due superfici | `Pet` (data di nascita come fatto `YYYY[-MM[-DD]]`, `petAgeOn` pura nei contratti, icona = chiave + nome di un colore dei token, `targets` = `ProductTarget` riusato), 5 operazioni `/api/pets` con 404 per l'animale altrui, `usePets` (età, conferma di rimozione) e `usePetForm` (peso come testo, 422 sui campi), `PetAvatar`/`PetCard`/`PetIconPicker` in coppia, schermata web e mobile da Profilo (non si disegna da ospite), elenco vuoto che invita; e2e web |
| il pannello tiene d'occhio quanto spendiamo, senza fingere di avere il saldo | Né Cerebras né Exa espongono un credito residuo (404 / solo chiave di servizio su richiesta): il contatore è la **nostra** contabilità, dichiarata tale in cima alla scheda «Consumi». `nv_search_calls` gemello di `nv_ai_calls` (stesso documento, `callLedger.ts` condiviso; `httpStatus` + due costi mai sommati: `costUsd` dichiarato, `estimatedCostUsd` da tariffa); la scrittura è un `onCall` **obbligatorio** in Exa e nell'estrattore del gradino 5 (che prima non scriveva nel registro: la spesa Cerebras era quasi tutta invisibile). `GET /api/admin/usage` (mese UTC `[1°, 1° succ.)`, budget da `NUTREVO_{AI,SEARCH}_MONTHLY_BUDGET_USD`, tariffa `NUTREVO_SEARCH_COST_PER_REQUEST_USD`, tutte spente); 402 di Exa = `exhausted`, 402/429 del modello = `refused` (stato vero, causa ignota), si spegne alla prima chiamata riuscita; avviso sopra le schede su web e telefono (`useAdminProviderUsage`). Costo per prodotto censito **non** fatto: i prodotti non registrano da quale gradino sono nati |
| un codice che non torna non si cerca, e uno sconosciuto chiede il nome | `checkBarcode`/`isReadableBarcode` puri in `contracts/src/domain/gtin.ts` (GTIN 8/12/13/14; altre lunghezze passano), usati da `useBarcodeScan` e da `createLookup` prima di ogni gradino; `LookupNotFoundReason` +`invalid_barcode` +`name_needed` (mai ricordati come buchi); `searchQueryOf` non cerca più il numero nudo; ricerca per nome (`useLookupNameForm`, `retryWithName`) tiene il codice letto; `rejectedFields` (`path:code`, mai il testo) in `nv_ai_calls` e nel log; barcode dei fixture resi validi |
| una ricerca per testo non risolve mai da sola, e «Come lo sai?» non c'è più | `catalogueSearch.ts`: «inequivocabile» = **un solo** prodotto corrisponde **e** il testo contiene ogni parola (normalizzata: minuscole, senza accenti né punteggiatura) di marca+nome; altrimenti `candidates` (max 3, i migliori per copertura poi per punteggio testuale, finestra di 12) con id `catalogue:<id>`, scelta senza AI, nessuna scrittura oltre alla riga del lookup, «non è tra questi» non censisce. Prima `fromCatalogue` serviva `items[0]`. Etichette della data di nascita riscritte. Non toccato: l'AI con un solo candidato ≥0,8 risolve ancora (è la sua `confidence`, non il catalogo) |
| si censisce un prodotto a mano dal pannello, anche da un indirizzo, su due superfici | `POST /api/admin/products` (201: prodotto + valutazione v1 + traccia `created`; il motore calcola, `rationaleSource` mai `ai` se non l'ha scritta un modello) e `POST /api/admin/products/extract` (bozza, **non salva**). Cifra di controllo del codice nello schema (`CreateProductRequest`), `sources` ≥1, cancello `petFoodEvidence` con `422 not_pet_food` che dice cosa manca, doppione = `409 duplicate_product` con il prodotto (`existing`, per codice o per marca+nome) e non un errore secco, cache del codice invalidata in `record`. Estrazione: `readProductPage` (nuovo, `discovery/pageReading.ts`) è la sequenza ritaglio→cancello di pagina→una chiamata, ora usata dal gradino 5 **e** dal pannello; indirizzi su rete privata rifiutati. `useProductCreateForm` + `productCreate.ts` (voto in anteprima con `scoreRecipe`, `readyDraft`, bozza salvata mentre si scrive: localStorage sul web, SecureStore a pezzi sul telefono). Fonte di un negozio fisico = `urn:nutrevo:shop:<negozio>:<giorno>` perché `SourceRef.url` è obbligatorio. 46 operazioni; e2e web |
| la ricerca AI non si fida più della sua stessa fiducia | Un solo candidato AI con `confidence` ≥ 0,8 risolve solo se il testo cercato nomina marca e nome per intero (`namesInFull`, la stessa funzione e la stessa normalizzazione del catalogo, in `catalogueSearch.ts`); altrimenti `candidates`, senza estrazione né scritture. Scansione col solo codice (nessun testo da confrontare): decide ancora la fiducia. `FAKE_INVALID_ANSWER_QUERY` ora nomina il candidato. `ai_unavailable` su `extractProduct` **non** messo in whitelist: la guardia di `whitelist.test.ts` vieta ogni stato ≥ 500, in attesa di decisione |
| il mobile esce da Expo Go, e il progetto nativo resta generato | `expo-dev-client` + `expo prebuild` (solo **Android**: su questa macchina mancano Xcode e CocoaPods; la configurazione resta valida per iOS). `android/`/`ios/` **non committati** (`.gitignore`, esclusi anche da Biome e dagli input Nx): la verità sta in `app.json` e nei plugin. `expo-build-properties` scrive a mano i predefiniti di Expo 58 (minSdk 24, compileSdk 37, targetSdk 36) perché siano nostri e visibili; `RECORD_AUDIO` spento in due modi (`recordAudioAndroid: false` + `blockedPermissions`), `edgeToEdgeEnabled` rimosso perché Android 16 lo impone (il perché sta in `ANDROID.md`: `app.json` non regge commenti). `expo-system-ui` aggiunto, perché `userInterfaceStyle: automatic` era una dichiarazione che non faceva niente; prebuild ora senza avvisi. `tools/nativePreflight.mjs` ferma `mobile:android`/`ios` **prima** di Gradle o di CocoaPods con l'elenco di cosa manca e il rimando a `docs/tech/ANDROID.md` (istruzioni per chi non ha mai costruito un'app). Misurato, non creduto: bundle Android post-prebuild di 1443 moduli, e una coppia di sonde `xxx.ts`/`xxx.native.ts` in un pacchetto condiviso prova che Metro prende la `.native` anche dopo il `resolveRequest` di `metro.config.js`. Nessuna build provata: l'SDK non c'è. Nessuna chiave di firma |
| il campo dell'indirizzo non si disegna dove le pagine non si leggono | `GET /api/capabilities`, pubblica, **solo booleani** (`pageReading`, `webSearch`; `textRefinement` aggiunto dall'ondata OCR), nomi di capacità e mai di fornitori; costruita una volta all'avvio dallo stesso `pageExtractor` che serve `extractProduct`. `useCapabilities` (tutto spento finché non si sa) e `canReadPages`/`pageReadingKnown` in `useProductCreateForm`; web e telefono mostrano `addressOff` al posto del campo; `capabilitiesMock` nella base degli scenari (tutto acceso); e2e: nessun campo, bottone o segnaposto. Il 503 di `extractProduct` resta fuori dalla whitelist: ora è il caso raro di configurazione cambiata a pagina aperta |
| la stessa inquadratura legge il codice **e** il fronte della confezione | OCR **sul dispositivo**, nessuna immagine sulla rete: `ocr.ts` (`tesseract.js`, import dinamico al primo fotogramma che vale la pena) e `ocr.native.ts` (**stub dichiarato**: il riconoscitore nativo si aggancia con la build di sviluppo; ML Kit consigliato e non provato), con il tipo in un terzo file (`ocrContract.ts`) e `ocrParity.test.ts` a tenerli insieme. Se compare un codice **vince lui** e il riconoscimento in volo si abbandona. Tre cancelli davanti all'unica cosa che costa: inquadratura ferma **900 ms** (sopra i ~600 ms in cui la mano si assesta, sotto il secondo oltre cui sembra rotta) e abbastanza chiara e contrastata (`frameGate.ts`, 8×8 luma dal componente); testo **nuovo** — almeno una parola che l'ultimo inviato non aveva, così una virgola in più non è testo nuovo — e non troppo povero (`textGate.ts`); e `capabilities.textRefinement` spento = **non si legge affatto**, in silenzio. `POST /api/scan/refinements` (49 operazioni) autenticata, **30 raffinamenti/10 min per persona** in `nv_rate_limits`, una sola chiamata sul modello di `recipeFromPage` (json_schema strict, risposta validata, prompt che tratta la lettura come dato), registrata in `nv_ai_calls` (`refineScanText`). Marca inventata impedita due volte: `confidence` < **0,7** non propone niente, e ogni parola proposta deve avere riscontro nel testo letto (`grounding.ts`, confusioni OCR normalizzate, budget di edit ¼ della parola e max 3) — `Purna`→`Purina` passa, `Royal Canin` mai letto no, e marca e nome si giudicano separati. `BarcodeScannerProps` estratte in `design-system/src/scannerContract.ts` (erano duplicate nei due file), `onFrame` con `capture()` **pigra**. Aperto: 502/503 fuori dalla whitelist (la guardia vieta ≥ 500, stessa decisione dell'ondata `extractProduct`); nessun e2e del percorso OCR, perché `tesseract.js` scaricherebbe wasm e dati di lingua da una CDN in una suite che non tocca la rete |
| la data di nascita chiede prima che cosa si sa, e l'account torna nella barra | Campo «Data di nascita» con un menù (data esatta, mese e anno, solo l'anno, più o meno quanti anni) e un secondo campo chiuso finché non si sceglie (`birthMode` parte da `null`; «più o meno» svuota la data di prima); etichette del modulo riviste («Esigenze particolari», «Mesi in più»…). Destinazioni web di nuovo **cinque** (Profilo in fondo), avatar tolto: lo slot di riempimento sparisce da sé (`slotsFor` intatto), voci dell'avatar in Profilo e `Drawer`; CLAUDE.md riscritto con la terza inversione |
| il mirino dice cosa sta succedendo, e solo il codice a barre è una certezza | **Perché l'OCR non partiva, misurato e non supposto**: non `MAX_STILL_DRIFT`, che il codice non raggiungeva nemmeno, ma `MIN_MEAN_LUMA = 40`. Una lattina lucida manda l'esposizione automatica dietro al riflesso e tutto il resto va in ombra: la media di un fotogramma modellato è **31**, quindi `too_dark` su ogni fotogramma, per sempre, con l'etichetta perfettamente leggibile sullo schermo. Soglie ritarate su misure, con il perché accanto: `MIN_MEAN_LUMA` 40 → **25** (sotto c'è solo un pollice sull'obiettivo), `MIN_LUMA_SPREAD` 18 → **8** (a 8×8 non vede la stampa ma la *disposizione*: il commento che diceva altro era falso; una lattina uniforme misurava 19, un punto di margine), `MAX_STILL_DRIFT` 6 → **12** (6 era il rumore di un sensore appoggiato; una mano misura p90 fra 5 e 9, una spazzata p90 15). **Il mirino parla**: `viewfinderStatus.ts` (chiavi, mai frasi) → `scanViewfinder` in `@nutrevo/i18n` → `statusLabel` su `BarcodeScanner` (web e mobile, `role="status"` / `accessibilityLiveRegion`): sto preparando il lettore · tieni fermo · troppo buio · avvicinati · sto leggendo. Il lettore che non si carica **lo dice**: `prepareRecognizer` nel contratto OCR con tre esiti (`ready`/`absent`/`unavailable`) — prima un wasm che non arrivava diventava «nessun testo in questo fotogramma» e taceva per sempre. **Certezza per provenienza**: solo un codice a barre risolve; nome scritto, foto e OCR sono proposte e si chiedono sempre (`provenanceOf`/`isCertain` in `catalogueSearch.ts`, consultati dal catalogo e dalla catena AI; `isUnequivocal`/`namesInFull` eliminati). Lo stato «da approvare» **non** è stato costruito: il punto è uno solo e segnato, `register()` in `lookupService.ts`, che riceve già la provenienza. Aperto: Parte 3 (il codice a barre che si attacca a un prodotto letto) **ferma**, perché ora si attacca a un prodotto in attesa di approvazione e quello stato non esiste ancora |
| le frasi di validazione smettono di essere inglesi, e il contratto smette di scriverle | «The birth date cannot be in the future» veniva dal messaggio di uno schema Zod: un contratto che scrive le parole dell'interfaccia, dalla porta laterale. Ora uno schema scrive **una chiave** o niente — `VALIDATION_MESSAGE_KEYS` (**40 chiavi**: 18 ricavate dalla coppia `(code, origin\|format)` che Zod 4 porta già, 22 esplicite per le regole del dominio, nate dalle combinazioni **realmente** usate e non da una tassonomia) e `validationMessageOf` in `contracts/src/domain/validationMessage.ts`, l'unico punto attraversato sia dal resolver del browser sia dal `422`. `ValidationIssue` porta `key` + `params`; `message` è diventato **`debugMessage`**, dichiaratamente tecnico, e la rinomina ha fatto enumerare al compilatore i 4 punti del backend che lo leggevano. `key` è una **stringa** e non l'enum chiuso: un test l'ha dimostrato — con l'enum, una chiave sconosciuta faceva fallire il parse dell'**intero** `422` e il campo restava pulito; chi scrive un issue passa da `validationIssue()` e la chiave la controlla il compilatore. `zodResolver` sostituito da `contractResolver` (la chiave e il suo limite impacchettati nell'unica stringa che `FieldError` regge, `validationMessageCodec`), frasi in `@nutrevo/i18n` (`lexicon/validation.ts`) con test di copertura sull'enum, cucitura nelle app in `src/i18n/fieldMessage.ts`. Codemod `tools/codemods/validationMessageKeys.mjs` (idempotente, `--dry-run`, controlli finali): 17 hook + 16 schermate, 34 letture di `error.message` diventate `fieldMessageProps`. prosa inglese tolta da **11 file** di `contracts/` (11 dei 18 controlli del nuovo `noFreeText.test.ts` erano rossi al primo giro) e da 3 punti di `business-logic`. `npm run verify` verde due volte |
| il mirino legge la finestra che disegna, e il ritaglio vale 14 volte il trattamento | **Il numero, misurato e non supposto** (`capturePipeline.test.ts`, 24 prove su confezioni sintetiche, stesse immagini per tutte le varianti): marca **e** nome recuperati **1/24 prima**, **14/24 dopo**. Causa 1 del brief **confermata**: `pictureOf` dava al riconoscitore `video.videoWidth/Height` interi — tavolo, mani, scaffale — mentre il mirino prometteva la finestra. Ora la geometria sta in **un posto solo** (`design-system/src/web/viewfinderWindow.ts`: `VIEWFINDER_WINDOW` → le due custom properties inline **e** `viewfinderCrop`, che tiene conto di `object-fit: cover`); il CSS non dichiara più nessun letterale e senza le proprietà la finestra crolla, rumorosamente. Causa 2 **confermata a metà e corretta**: `CAPTURE_MAX_SIDE = 1024` era il lato dell'**intero fotogramma**, quindi un nome prodotto di 18 px ne arrivava 9 — ora il lato è quello del **ritaglio**, `CAPTURE_TARGET_SIDE = 1600` con `MAX_UPSCALE = 2` (oltre non c'è informazione, solo costo al quadrato), e lo stesso nome ne arriva 36. **Ma il trattamento è stato smentito dalla misura**: crop nudo 14, allargamento del contrasto 11, binarizzazione adattiva Sauvola 10 — un riconoscitore binarizza da sé e localmente, e farlo prima gli toglie la decisione con meno informazione di quanta ne ha. Resta la sola **scala di grigi** (Rec. 601, quella che farebbe comunque). Le tre varianti restano nel banco e il banco **impone** che quella che spedisce sia la migliore. **Più fotogrammi, i migliori**: `BURST_FRAMES = 5` (~1 s a 4 Hz) raccolti dopo la finestra di immobilità, `READINGS_PER_BURST = 2` letti, scelti con la **varianza del laplaciano** su una griglia 64×64 del ritaglio (`sharpness.ts`) — la miniatura 8×8 del cancello non ha più bordi da misurare, ed è il punto. **Unione per accordo**: `RecognizeText` ora torna `Reading` (testo + parole con la confidenza di `tesseract`), `mergeReadings.ts` somma le confidenze fra letture, una per lettura, e tiene chi arriva a **0,6** — una parola vista due volte a 40 sopravvive, la stessa vista una volta no; non unisce mai *caratteri*, perché decidere che una `l` era una `I` è vocabolario e spetta al modello. Una sola chiamata di raffinamento per raffica, sul testo unito. **Il mirino distingue**: nuova chiave `illegible` («Non riesco a leggere l'etichetta: avvicinati»), che non è `hold_still`. `ocr.native.ts` resta stub e resta coerente per costruzione (il tipo è importato, non ricopiato); `CAPTURE_DETAIL_SIDE` e `DETAIL_SIDE` sono tenuti uguali dal **compilatore** in `apps/web/src/platform/scannerDetailParity.ts`, perché i due pacchetti non possono importarsi. **Scoperta che cambia la diagnosi, da verificare prima di continuare**: l'utente prova da Brave su **iPhone**, cioè WebKit, e noi proviamo solo su Chromium (`playwright.config.ts` ha un progetto solo; in cache c'è solo chromium). `tesseract.js` 7 scarica **tre** cose da `cdn.jsdelivr.net` al primo uso (worker, core wasm, dati `ita`), e `prepareRecognizer` **non ha scadenza**: se quelle richieste restano appese — scudi di Brave, rete di un negozio — lo stato resta `preparing` per sempre, cioè «sembra che lavori e non esce niente», che è esattamente il sintomo. Nessun `OffscreenCanvas` né API di canvas recenti nel percorso di cattura: sospetto 3 scagionato. Aperto e **da decidere**: ospitare noi gli asset di tesseract, scadenza su `prepare`, progetto WebKit nei test e2e, confronto fra motori. `npm run verify` verde due volte | 
| nessuna attesa senza scadenza, il motore è nostro, e si prova anche su WebKit | **(a) La scadenza.** `prepareRecognizer` scaricava il motore senza niente intorno: una richiesta *rifiutata* viene respinta e si gestiva, una **bloccata** — scudi del browser, portale captive, un negozio con una tacca — non si risolve e non fallisce, e il mirino diceva «sto preparando il lettore…» per sempre mentre l'hook restava `busy` e buttava via ogni fotogramma. `deadline.ts` (`awaitWithin`, puro, non lancia mai, ripulisce ogni timer) con **due** tacche: `PREPARE_SLOW_MS` **5 s** — sotto il secondo un'attesa non è un'attesa, verso i dieci chi tiene il telefono contro una scatola ha già concluso che non succede niente — e `PREPARE_DEADLINE_MS` **30 s**, perché 5,4 MB su una rete che li consegnerà arrivano molto prima e su una che non li consegnerà non arriveranno in questa scansione. `READ_DEADLINE_MS` **20 s** sulla lettura, stessa ragione e stesso guasto se mancasse. Nuovo `ReaderPhase`/chiave `preparing_slowly` («Sto ancora preparando il lettore: la prima volta può volerci un po'. Intanto il codice a barre funziona.»), `unavailable` riscritta da «non parte» a «non riesce» perché ora ci si arriva in due modi, e **la via d'uscita**: `retryReader()` + bottone «Riprova a leggere la confezione», che ritenta **solo** il lettore e lascia in piedi la scansione del codice. **(b) Gli asset sono nostri.** `tesseract.js` 7 scaricava worker, core wasm e dizionario da `cdn.jsdelivr.net`: tre richieste a terzi da una pagina con la fotocamera aperta. Ora li emette Vite (plugin `nutrevo-tesseract-assets` in `apps/web/vite.config.ts`, letti da `node_modules` a build time, serviti anche in `dev`), a percorsi **fissi e non hashati** perché `corePath` e `langPath` sono cartelle a cui la libreria aggiunge un nome. Niente file copiati a mano, niente deroga al divieto di `fetch` (è la libreria a scaricare dal nostro origine). Pesi misurati: utente **5,4 MB una volta sola** (un core 3,7 + modello 1,6 + worker 0,1), deploy **12,8 MB** (tre core LSTM, così la rilevazione SIMD può scegliere e Safari < 16.4 continua a leggere); bundle principale **invariato a 1066 KB**. Licenze dichiarate in `ocr.ts`: tesseract.js 7.0.0 e tesseract.js-core 7.0.0 Apache-2.0, `@tesseract.js-data/ita` 1.0.0 **MIT** (unica dipendenza nuova, 1,58 MB). La cucitura fra il prefisso nel plugin e quello in `ocr.ts` è tenuta da `tesseractAssets.e2e.ts`, che chiede al server ogni percorso su **tutt'e due** i motori. **(c) WebKit nei test**, progetto nuovo sul solo percorso di scansione (su iOS ogni browser è WebKit: provavamo un motore diverso da quello su cui l'utente fallisce). **E ha trovato subito un guasto vero, non un artefatto**: `video.play()` **rifiuta** con `AbortError` quando qualcosa la sostituisce — Chromium tace, WebKit no — e il componente trattava ogni rifiuto come «l'anteprima non parte», dicendo a ogni iPhone che la fotocamera non era disponibile su uno stream vivo. Due correzioni: `isSupersededPlayback` (sostituita ≠ rifiutata) e, a monte, `onFrame` non cambia più identità quando arriva `capabilities.textRefinement` — quel cambio **riapriva la fotocamera** a ogni scansione, un attimo dopo il montaggio, ed era lui a interrompere il `play()`. **Il test instabile era uno solo e non era dei test.** Non `scanNameNeeded`: il flag `--use-fake-device-for-media-stream` dà a Chromium headless un dispositivo **condiviso**, e con `fullyParallel` ogni tanto uno dei browser se lo vede rifiutare — la pagina diceva correttamente «La fotocamera non è disponibile» e falliva la prima asserzione dopo la fotocamera, che di volta in volta era in un file diverso. Misurato prima: **1 fallimento su 10** corse intere, **6 su 30** ripetendo i tre file di scansione su quattro worker. Flag rimossi, `e2e/camera.ts` dà a ogni pagina una fotocamera propria fatta di un canvas (creata alla prima chiamata, non nell'init script: misurato, su WebKit un canvas catturato prima del documento non produce fotogrammi). Dopo: **7 corse intere pulite e 100/100 nello stesso scenario di stress**. Aperto: niente COOP/COEP (serve un numero di secondi su WebKit, come chiesto); confronto fra motori ondata a sé; il trattamento resta nel componente web finché ML Kit non si aggancia; nessun test esegue ancora il motore davvero — ma ora che gli asset sono serviti da noi **è diventato possibile**. `npm run verify` verde due volte | 
| i millisecondi, finalmente misurati: il sospetto della lentezza è smentito | **Misurato, non supposto** (`tools/ocrbench/run.mts`, `tesseract.js` 7 vero in Node su un Mac, stesse scene del banco): preparazione del motore **95–106 ms** a modello su disco; una lettura del ritaglio che spediamo (1174×782) **32–70 ms** su una confezione a due righe e **187 ms / 714 ms** su un'etichetta fitta a 6 e 14 righe di stampa. Anche a 5–10× più lento su un iPhone a thread singolo restiamo **sotto il secondo e mezzo**, contro una scadenza di lettura di **20 s**: la scadenza non sta tagliando niente, e due letture per raffica costano circa un secondo, non venti. **Le leve del brief restano tutte in tasca**: `tessedit_pageseg_mode` non cambia i tempi in modo utile (3/6/11/12 stanno tutti fra 18 e 70 ms), e il lato del ritaglio non li cambia perché **non li cambia nemmeno l'immagine** — con una finestra di ~590×390 px di sensore e `MAX_UPSCALE = 2` ogni richiesta sopra **1174** produce lo stesso ritaglio: 1600 non è mai stato 1600, e 1400 e 1600 sono bit per bit la stessa cosa. **Quello che conta è quanta stampa c'è, non quanti pixel.** `ScanTimings` (`business-logic/src/scan/timings.ts`, puro: solo durate e conteggi, mai una parola di quello che la fotocamera ha visto) misura preparazione, ogni lettura e quante la scadenza ne taglia; `formatScanTimings` in `@nutrevo/i18n` la dice in italiano e `ScanScreen` la mostra sotto il mirino — chi segnala legge i numeri senza aprire strumenti da sviluppatore su un telefono. Il banco dell'accuratezza stampa anche il **costo del ritaglio** (17 ms/fotogramma nudo, 27 con Sauvola). **Sospetto dell'Orchestratore smentito, e la diagnosi si sposta**: «Sto leggendo…» è anche la frase di «fotogramma fermo e nessuno sta facendo niente» (`viewfinderStatus`: `still` → `reading`), e dopo una raffica il cancello si **disarma** finché l'inquadratura non si muove — una lattina tenuta ferma produce esattamente lo schermo della segnalazione senza che nulla sia in volo. Aperto e non fatto: il disegno nuovo (conto alla rovescia di 5 s, fotocamera che si chiude, «ricerca in corso») è un'ondata a sé e non è stato cominciato; nessuna misura a fotocamera accesa contro spenta (serve un dispositivo, da Node non si fa); COOP/COEP non proposti, perché senza un collo di bottiglia nei tempi non hanno un numero che li giustifichi. `npm run verify` verde due volte |
| cinque secondi dichiarati, poi la fotocamera si chiude: niente resta più appeso | **La causa vera della segnalazione, e la sua rimozione.** L'innesco era l'immobilità: 900 ms fermi → una raffica → `armed: false`, e chi teneva ferma una lattina **non ne otteneva mai una seconda**; con «Sto leggendo…» che era anche la frase di «fotogramma fermo e nessuno sta facendo niente». Adesso: primo fotogramma → **conto alla rovescia di 5 s visibile** (numero grande nel mirino + «Tieni la confezione nel riquadro») durante il quale il motore scende **in parallelo** (gli unici 5 s gratis che la schermata abbia), a zero la **fotocamera si chiude** e il riquadro sparisce con lei, pannello «Ricerca in corso» con a che punto è («Lettura 2 di 3», mai una percentuale finta) e **«Annulla»**, poi la proposta oppure «Non siamo riusciti a leggere l'etichetta» con «Prova di nuovo» **e il modulo marca+nome** (`NameNeeded` esportato da `LookupPanel`, stesso react-hook-form, nessun secondo modulo da tenere in riga). Il codice a barre interrompe il conto e vince, come prima. **Il cancello ha cambiato mestiere**: `frameVerdict` filtra mossi e bui *durante* la finestra; `observeFrame`/`armed`/`STILLNESS_WINDOW_MS` **rimossi** insieme al difetto che portavano. **Nessuno stato può restare appeso, e la regola sta dove si dichiarano gli stati**: `scanPhase.ts` con `SCAN_PHASE_ESCAPES` (ogni fase → scadenza o bottone) e un test che lo impone; tetto scritto `RECOGNISE_CEILING_MS` 60 s = prepare 30 + 3×`READ_DEADLINE_MS`. **Numeri, non sentimento**: `READINGS_PER_SCAN` 2 → **3** e `READ_DEADLINE_MS` 20 s → **10 s**, perché una lettura vera costa 0,03–0,74 s (`tools/ocrbench`) e tre letture a fotocamera chiusa non fanno aspettare nessuno; `COLLECT_KEEP` 8 (classifica per nitidezza, costo di memoria fisso). **Frasi ambigue, cercate e tolte**: `reading` e `illegible` fuori da `ViewfinderStatus`, che ora parla **solo** durante la raccolta (`idle` ovunque altrove, provato su tutte le fasi) e ha una chiave positiva nuova, `holding` («Va bene così, resta fermo»); `preparing`/`preparing_slowly` passati al pannello come `SearchingStep`, perché 5 s finiscono prima che un'attesa sia lunga; `scanReadingFailed` dice quattro esiti distinti (`unreadable`, `reader_unavailable`, `service` — «abbiamo letto ma non siamo riusciti a completare», che non è «non siamo riusciti a leggere» — e `cancelled`). `countdownLabel`/`countdownHint` su `BarcodeScanner` (web + mobile, informazione e mai un comando dentro l'inquadratura). La riga dei tempi è **rimasta ma si è spostata**: compare solo nel pannello del fallimento, perché il conto alla rovescia ha già i suoi numeri sotto gli occhi. e2e nuovo `scanCountdown.e2e.ts` (chromium **e** webkit): il conto si vede e a zero succede qualcosa comunque. **Non fatto**: il paragrafo delle superfici in `CLAUDE.md` (testo pronto nel rapporto, ma un agente non modifica `CLAUDE.md`); nessun e2e che faccia girare `tesseract` davvero; mobile aggiornato per parità ma non provato su un dispositivo. `npm run verify` verde due volte |
| il pannello che toglie la quarta ipotesi, e il secondo prima del conto | **Parte 1 — visibilità sul dispositivo.** Tre segnalazioni, due diagnosi sbagliate, e nessun numero: sul telefono non c'era niente da leggere. Ora in fondo alla schermata di scansione, **web e mobile**, c'è «Dettagli tecnici dell'ultima lettura» (una voce che si vede, non un gesto segreto; mai sopra la fotocamera). Mostra fase ed esito, la **geometria vera** — `videoWidth × videoHeight`, riquadro in px CSS, `remPx`, `CropRect` e dimensione finale dell'immagine letta, misurata **una volta sola** da `geometryOf` in `BarcodeScanner.tsx`, che è anche quella che `captureOf` usa per disegnare, così non ci sono due risposte a «che cosa abbiamo dato al riconoscitore» — i fotogrammi **visti / tenuti / scartati per motivo** (`too_dark`, `no_contrast`, `moving`), ogni lettura con durata, caratteri, scadenza e **testo grezzo**, e il giudizio con **quale regola** ha bocciato. Per dirlo, `isWorthRefining` è diventata `refineVerdict` (unione discriminata, `too_few_words | too_light | nothing_new`; il booleano resta come scorciatoia e un test prova che i due rispondono identico su otto casi): **comportamento invariato**. Costruito per i confini: `business-logic` produce chiavi e numeri (`scanDiagnosticFacts`, mai una parola di nessuna lingua), `@nutrevo/i18n` le parole (`scanDiagnosticLabels`, `scanDiagnosticWords`), `design-system/{web,mobile}` disegna righe già scritte. **Niente esce dal dispositivo** e il testo grezzo è dato non fidato. **Si raccoglie solo dopo la prima apertura** del pannello (la geometria è un calcolo di layout per fotogramma) e il ref non torna mai spento, o la scansione che la persona sta per rifare apposta tornerebbe a non misurare niente; i contatori si pubblicano sul battito del conto, che ridisegna comunque. **Parte 2 — la fase di avvio chiesta dall'utente**: `arming`, `ARM_WINDOW_MS` 1 s, con la sua voce in `SCAN_PHASE_ESCAPES`; al centro «L'analisi partirà a breve…» (`centreLabel`, nuovo su tutt'e due i `BarcodeScanner`), poi il conto con «Scansione in corso» — `countdownHint` cambia parole perché «tieni la confezione nel riquadro» lo diceva già la riga di stato. I fotogrammi di quel secondo **si buttano apposta**; la fotocamera è aperta e un codice vince anche lì. **Diagnosi, dichiarata come sospetto e non come fatto**: il giro muore prima della rete e i tre esiti possibili li separa ora il pannello. Il più probabile è **framesKept = 0** — `thumbnailOf` riduce 1080p a 8×8 con un solo `drawImage` e, a differenza di `captureOf`, **non imposta `imageSmoothingQuality`**: su WebKit un rapporto di 240:1 in qualità bassa è quasi campionamento puntuale, i 64 valori ballano a ogni fotogramma e `drift` supera `MAX_STILL_DRIFT` sempre, mentre Chromium filtra e non se ne accorge. Non corretto e **nessuna soglia toccata**: non è provabile da qui, e il pannello lo dirà in uno screenshot. Scagionata invece l'ipotesi «`textRefinement: false`»: il motore è stato scaricato, e `prepare()` parte solo se `enabled`. `npm run verify` verde |
| il fronte si legge **ruotando**, non tenendo fermo: Sweep | **Ondata 1 (`docs/tech/SCAN-SWEEP.md`), e il difetto era strutturale**: `frameGate.ts` scartava ogni fotogramma mosso, quindi su un cilindro fermo = mezza etichetta, rotazione = zero fotogrammi. Ora: cinque secondi in cui l'utente **ruota lentamente la confezione**; cancello di immobilità **rimosso** con la sua storia (`FrameVerdict = too_dark | no_contrast | clear`), raccolta per **4 bucket temporali** con i 3 più nitidi per bucket (`COLLECT_KEEP = 12`, `READINGS_PER_SCAN = 6`, `bucketOf`/`readingOrder` pure — l'angolo prima della nitidezza: sei fotogrammi fermi sullo stesso quarto di giro non ricompongono niente), ogni fotogramma letto sulla **banda centrale al 55%** (`band.ts`, pura; il canvas vive nel gemello `ocr.ts` con type guard accanto a ogni uso, perché il typecheck mobile non ha `lib.dom`), letture unite dall'accordo **invariato**. **Il trattamento è solo il taglio**: il banco aveva già misurato che contrasto e Sauvola peggiorano (14/24 → 11 → 10), e il documento lo ferma per iscritto così che nessuno lo riproponga. **Difetto reale trovato dal nuovo e2e, e spiegava metà dei fallimenti silenziosi**: `tesseract.js` 7 risponde `blocks: false` **di default** → `wordsOf` non ha mai visto parole con confidenza → `mergeReadings` era codice morto in produzione; fix `{ blocks: true, text: true }`, `scanSweep.e2e.ts` nato rosso sopra. `refineScanTextMock` **non esisteva**: aggiunto, schema-checked. **Misurato sul banco di rotazione** (`sweepPipeline.test.ts`): finestra piena singola **5/32**, banda+bucket+unione **20/32**. Chiavi mirino `rotate`/`turning` al posto di `hold_still`/`holding`; conto «Ruota lentamente la confezione nel riquadro»; `RECOGNISE_CEILING_MS` 90 s vincolato dal test alla **somma dei pezzi**; `outOfBucket` nel pannello. La **cucitura a livello di immagine (OpenCV, ondata 3) è decisa ma gated dai numeri del pannello**, non aperta. Mobile invariato (`ocr.native.ts` resta lo stub dichiarato): il web è il banco di prova fino alle licenze store. `npm run verify` verde |
| la guida insegna il gesto che la catena sa usare | **Ondata 2.** Spariscono i quattro angoli del riquadro: al loro posto la **guida animata** nella finestra — cilindro bianco con due tacche d'etichetta che lo attraversano comprimendosi verso gli orli (campioni su sinusoide, `x = sin θ`, larghezza `|cos θ|`), **fascia centrale al 55%** (lo stesso numero che `band.ts` taglia davvero: specchio dichiarato in commento, decorativo non compilato) e freccia del verso. Numeri del disegno in **un file solo** per le due piattaforme (`sweepGuide.ts`); web SVG inline + keyframes CSS dal token `durations.slow`, `prefers-reduced-motion` → statica; mobile `react-native-svg` + un solo `Animated.loop` con `useNativeDriver: true`. Vincoli tenuti: `viewfinderWindow.ts` **non toccato di un pixel** (la geometria del ritaglio è misurata), `scannerContract.ts` **solo prosa**, overlay `aria-hidden` senza testo né comandi — provato anche dal selettore «zero elementi interattivi dentro l'overlay». `scanGuide.e2e.ts` **provato per mutazione** (`animation: none`→`1ms` rossa su chromium e webkit). **Non fatto**: misura su dispositivo (il jank, se c'è, si vede lì; il recesso è tutto dentro `mobile/SweepGuide.tsx`); la frase `scanUnreadable` del percorso **codice a barre** dice ancora «con la confezione ferma» — lì è il gesto giusto, ma è la prossima copia da rileggere. `npm run verify` verde |
