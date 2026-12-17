# Nutrevo — costruire l'app Android

Scritto per chi **non ha mai costruito un'app Android**. Ogni comando si copia e si incolla così
com'è; ogni passo dice **come si capisce che è andato bene**. Dove c'è una scelta, è già fatta: dove
leggi «scegli questo», scegli quello e basta.

I comandi che iniziano con `npm` o con `node` vanno dati **dalla radice del repository**
(`~/git/nutrevo`); gli altri da qualunque cartella.

Aggiornato il 2026-12-17.

---

## Prima di cominciare: quanto costa

| | |
|---|---|
| Tempo, la prima volta | circa **due ore**, di cui quasi tutte di attesa |
| Da scaricare | Android Studio **~1,2 GB**, l'SDK che installa **~5-8 GB**, Gradle e le librerie native alla prima build **~2 GB** |
| Spazio su disco | tieni liberi **20 GB** |
| Serve | una connessione che regga quei download e un telefono Android con un cavo USB |

Dopo la prima volta non si rifà più niente di tutto questo: si lavora in TypeScript e l'app si
ricarica da sola.

---

## Perché siamo qui

Fino a oggi il mobile girava dentro **Expo Go**, l'app che si scarica dallo store e che contiene già
compilati i moduli nativi che Expo decide. Comoda, finché ciò che serve è nel suo elenco. L'OCR non
c'è, e non c'è modo di aggiungercelo: Expo Go non si estende.

Quindi passiamo a una **build di sviluppo**: la stessa cosa di Expo Go, ma costruita da noi, con
dentro i nostri moduli nativi. Si installa una volta sul telefono e poi si lavora esattamente come
prima.

**Non è un eject.** Si usa `expo prebuild`, che *genera* la cartella `android/` a partire da
`app.json` e dai plugin: `expo-camera`, `expo-secure-store`, `expo-status-bar`, `expo-system-ui`
continuano a funzionare come sempre. La differenza è che il progetto nativo adesso esiste su disco.

**`android/` e `ios/` non si committano** e sono in `.gitignore`. La verità sta in `app.json` e nei
plugin; il progetto nativo è un prodotto, come `contracts/openapi.json` è un prodotto degli schemi
Zod. Chi modifica un file dentro `android/` lo perde al prossimo `prebuild`, in silenzio: se serve
una modifica nativa, si scrive un plugin di configurazione.

**iOS è rimandato, non chiuso.** Su questa macchina non ci sono né Xcode né CocoaPods. La
configurazione è già completa anche per iOS: il giorno che Xcode ci sarà, basterà
`npm run prebuild:ios -w @nutrevo/mobile` senza rimettere mano a niente.

---

## Passo 0 — cosa c'è già

Verificato su questa macchina il 2026-12-17: Node 24 c'è, Java (Temurin 25) c'è, l'**SDK Android
manca**. Xcode e CocoaPods mancano pure, ma servono solo a iOS e iOS è rimandato.

Quindi l'unica cosa da installare è l'SDK Android, e il modo più semplice è installare Android
Studio, che se lo porta dietro.

---

## Passo 1 — installare Android Studio

1. Apri <https://developer.android.com/studio>.
2. Premi il bottone di download e, quando ti chiede la versione, scegli **Mac (Apple silicon)**.
   Questa macchina è arm64: la versione Intel funzionerebbe lenta o per niente. (~1,2 GB)
3. Accetta le condizioni, aspetta il download, apri il `.dmg` e trascina **Android Studio**
   nella cartella `Applicazioni`.
4. Apri Android Studio dalla cartella Applicazioni. macOS chiede conferma perché è scaricato da
   internet: **Apri**.
5. Parte un assistente di primo avvio. Rispondi così:
   - *Import settings* → **Do not import settings**;
   - *Install Type* → **Standard**;
   - tema → quello che preferisci, non cambia niente;
   - *Verify Settings* → **Finish**.
6. Adesso scarica l'SDK (~5-8 GB). Possono volerci venti minuti o un'ora. Lascialo fare.

**Come capisci che è andata bene:** alla fine l'assistente mostra «Downloading Components» completato
e si apre la finestra di benvenuto di Android Studio, quella con l'elenco dei progetti (vuoto) e il
bottone **More Actions**.

---

## Passo 2 — aggiungere i due pacchetti che mancano

L'installazione standard non mette gli strumenti da riga di comando, che a noi servono.

1. Nella finestra di benvenuto: **More Actions → SDK Manager**.
2. Scheda **SDK Platforms**: metti la spunta su **Android 16.0 ("Baklava") — API 37**. È la
   `compileSdk` del progetto: serve quella, non una più vecchia.
3. Scheda **SDK Tools**: metti la spunta su **Android SDK Command-line Tools (latest)**.
   Controlla che siano già spuntati anche **Android SDK Build-Tools** e **Android SDK
   Platform-Tools**: dopo l'installazione standard di solito lo sono.
4. Premi **Apply**, poi **OK** sulla finestra che elenca cosa scaricherà, poi accetta la licenza.
5. Quando finisce, **Finish** e chiudi la finestra con **OK**.

**Come capisci che è andata bene:** riapri **SDK Manager**; nella colonna *Status* le quattro voci
dicono **Installed**.

---

## Passo 3 — dire alla shell dove sta l'SDK

Android Studio ha installato l'SDK in `~/Library/Android/sdk`, ma non lo scrive da nessuna parte:
Gradle e la CLI di Expo lo cercano nella variabile `ANDROID_HOME`, che va messa a mano.

Copia e incolla **tutto questo blocco** in un terminale, in una volta sola:

```sh
cat >> ~/.zshrc <<'EOF'

# SDK Android (aggiunto a mano: Android Studio non lo fa)
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
EOF
source ~/.zshrc
```

Poi, **in ogni altro terminale già aperto**, dai `source ~/.zshrc` oppure chiudilo e riaprilo: le
variabili non arrivano da sole nei terminali aperti prima.

**Come capisci che è andata bene:**

```sh
echo $ANDROID_HOME && adb --version
```

La prima riga deve stampare un percorso che finisce con `/Library/Android/sdk`, la seconda
`Android Debug Bridge version …`. Se dice `command not found: adb`, il blocco qui sopra non è
arrivato dove doveva: rileggi il passo.

---

## Passo 4 — accettare le licenze

Gradle si rifiuta di scaricare qualunque pacchetto finché le licenze non sono accettate, e l'errore
che stampa in quel caso parla di un pacchetto mancante, non di una licenza: toglierselo di torno
adesso costa un minuto e fa risparmiare un'ora di ricerche.

```sh
sdkmanager --licenses
```

Chiede una licenza alla volta. Rispondi **`y`** a tutte, finché non torna il prompt.

**Come capisci che è andata bene:** l'ultima riga dice `All SDK package licenses accepted.`
(oppure `All SDK package licenses accepted` seguito dal prompt).

---

## Passo 5 — il controllo unico

Dalla radice del repository:

```sh
node tools/nativePreflight.mjs --platform android
```

**Come capisci che è andata bene:** stampa esattamente

```
Toolchain android: a posto.
```

Se invece elenca dei punti, quelli sono i passi 1-4 che non hanno attecchito: li nomina uno per uno.
Non andare avanti finché questa riga non compare.

Lo stesso controllo gira **da solo** prima di ogni build: `npm run mobile:android` non entra mai in
Gradle senza strumenti, e al loro posto rimanda qui.

---

## Passo 6 — collegare il telefono

**Usa un telefono Android vero, non un emulatore.** L'emulatore esiste, ma la fotocamera finta non
legge un codice a barre su una scatola e per quello che stiamo costruendo è tempo perso. (Se proprio
non hai un telefono Android, in fondo c'è come fare con l'emulatore.)

1. Sul telefono: **Impostazioni → Informazioni sul telefono**, poi tocca **sette volte** la voce
   **Numero build**. Compare «Ora sei uno sviluppatore».
2. Torna in **Impostazioni → Sistema → Opzioni sviluppatore** e attiva **Debug USB**.
3. Collega il telefono al Mac con un cavo **dati** (molti cavi in giro caricano soltanto: se al
   passo dopo non succede niente, è quasi sempre il cavo).
4. Sul Mac:

   ```sh
   adb devices
   ```

5. Sul telefono compare «Consentire il debug USB?»: spunta **Consenti sempre da questo computer** e
   premi **Consenti**. Poi ridai `adb devices`.

**Come capisci che è andata bene:** `adb devices` stampa una riga con un codice seguito da
**`device`**. Se finisce con `unauthorized`, la richiesta sul telefono non è stata accettata; se non
stampa nessuna riga, è il cavo o il Debug USB.

---

## Passo 7 — la prima build

```sh
npm run mobile:android
```

Cosa fa, in ordine: controlla gli strumenti, genera `android/`, scarica **Gradle 9.4.1** e le
librerie native (~2 GB), compila, installa l'app sul telefono e la avvia.

**La prima volta ci mette molto: da venti minuti a un'ora.** Non è un sintomo, è la prima volta. Il
terminale resta fermo a lungo su righe come `> Task :app:compileDebugKotlin`: è normale, lascialo
lavorare.

**Come capisci che è andata bene:** il terminale stampa `BUILD SUCCESSFUL`, e sul telefono si apre
da sola un'app chiamata **Nutrevo**.

---

## Passo 8 — il lavoro di tutti i giorni

Da adesso **Expo Go non serve più**. Ogni mattina:

```sh
npm run dev:mobile
```

Apri l'app Nutrevo sul telefono: si collega da sola al Mac e da lì in poi ogni salvataggio ricarica
la schermata.

**Come capisci che è andata bene:** il terminale mostra il codice QR e la riga
`Logs for your project will appear below`; sul telefono l'app smette di dire che cerca il server.

Una nuova build (`npm run mobile:android`) serve **solo** quando cambia qualcosa di nativo: una
dipendenza con codice nativo, un plugin, un permesso, `app.json`. Per il TypeScript, mai.

Il backend è un'altra cosa e si accende come sempre, con `tools/stack up --backend`; il telefono
deve poter raggiungere l'indirizzo di rete locale del Mac sulla porta 8445.

---

## Se hai cambiato `app.json`

```sh
npm run mobile:prebuild
```

rigenera `android/`. Se qualcosa lì dentro si è ingarbugliato:

```sh
npm run prebuild:clean -w @nutrevo/mobile
```

lo butta via e lo rifà da zero. Si può sempre fare: in quella cartella non c'è niente di nostro.

---

## Quello che non abbiamo fatto, e perché

- **Nessuna chiave di firma, nessun account.** Una build di *sviluppo* si firma da sé con la chiave
  di debug che Android genera in locale, e va benissimo per il telefono di chi sviluppa. Una build
  di **rilascio** — quella che si pubblica — vuole un keystore vero, che è un segreto e una
  decisione: si genera quando servirà, non prima, e non lo genera un agente.
- **Nessuna build provata.** Senza SDK non si poteva: tutto ciò che sta qui sopra è preparato e
  controllato sulla configurazione, non visto girare. Se un passo non torna, è un difetto di questo
  foglio: segnalalo invece di aggirarlo.

---

## Quando non funziona

| Sintomo | Causa | Rimedio |
|---|---|---|
| `Non posso costruire l'app Android: la macchina non ha ancora gli strumenti` | il preflight ha trovato un buco | fa l'elenco lui: rileggi i passi 1-4 |
| `command not found: adb` o `sdkmanager` | il terminale è stato aperto prima del passo 3 | `source ~/.zshrc` |
| `SDK location not found` | `ANDROID_HOME` non è arrivata a Gradle | come sopra |
| Gradle si lamenta della versione di Java | Gradle 9.4.1 regge Temurin 25, ma l'Android Gradle Plugin può volerne una più vecchia | `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` e ridai il comando |
| `adb devices` non stampa niente | cavo di sola carica, Debug USB spento, autorizzazione non data | passo 6 |
| `BUILD FAILED` con `license not accepted` | passo 4 saltato | `sdkmanager --licenses` |
| l'app si apre ma dice che non trova il bundle | Metro non è acceso | `npm run dev:mobile` |
| hai cambiato `app.json` e non cambia niente | `android/` è vecchio | `npm run prebuild:clean -w @nutrevo/mobile`, poi `npm run mobile:android` |
| `npm run lint` si lamenta di file dentro `android/` | l'esclusione di `biome.jsonc` è stata tolta | rimettere `!frontend/apps/mobile/android` fra gli `includes` |

---

## Dove stanno le decisioni

| Cosa | Dove |
|---|---|
| permessi, nome, schema, icone, tema | `frontend/apps/mobile/app.json` |
| `minSdkVersion`, `compileSdkVersion`, `targetSdkVersion` | plugin `expo-build-properties` in `app.json` — oggi 24 / 37 / 36, che sono i valori predefiniti di Expo SDK 58, scritti a mano perché siano **nostri e visibili** invece che ereditati in silenzio |
| risoluzione dei pacchetti del monorepo | `frontend/apps/mobile/metro.config.js` |
| comandi | `scripts` di `frontend/apps/mobile/package.json` e della radice |
| controllo degli strumenti | `tools/nativePreflight.mjs` |

### Tre scelte di `app.json` che è bene non disfare

`app.json` è JSON e **non può contenere commenti**: le tre righe che altrimenti starebbero lì
accanto stanno qui.

**`RECORD_AUDIO` è spento, due volte.** `expo-camera` lo chiederebbe, perché la stessa libreria sa
registrare video. Noi leggiamo codici a barre e non registriamo niente: `recordAudioAndroid: false`
nel plugin e `blockedPermissions` in `android`. Un'app che chiede il microfono senza usarlo è
un'app di cui non ci si fida.

**`SYSTEM_ALERT_WINDOW` c'è, e va bene così.** Lo aggiunge `expo-dev-client` per il suo menù di
sviluppo. Resta finché costruiamo solo build di sviluppo; in una build di rilascio
`expo-dev-client` non ci sarà, e il permesso sparirà con lui.

**`edgeToEdgeEnabled` è stato tolto, e non va rimesso.** Era `"android": { "edgeToEdgeEnabled": true }`.
Il `prebuild` di Expo 58 ora lo rifiuta con un avviso esplicito: **Android 16 rende l'edge-to-edge
obbligatorio**, quindi quella voce non è più una scelta e la sua presenza serve solo a far comparire
un avviso a ogni rigenerazione. Chi la rimette si ritrova lo stesso rifiuto senza capirne il motivo.

Conseguenza sull'interfaccia, perché non è solo configurazione: il contenuto **si disegna sotto** la
barra di stato e sotto la barra di navigazione del sistema, sempre. Non è un cambiamento rispetto a
ieri — `edgeToEdgeEnabled: true` diceva già questo — e il guscio è già costruito di conseguenza:
`AppBar`, `TabBar` e `Sheet` di `design-system/mobile` leggono `useSafeAreaInsets` e riservano lo
spazio. Resta che **nessuno l'ha ancora visto su un apparecchio vero**: la prima volta che l'app si
apre, la cosa da guardare per prima è se la prima riga in alto e l'ultima in basso sono scoperte.

### Quando arriverà la libreria OCR

Non è ancora scelta, e non va scelta qui. Quando ci sarà, il giro è: installarla con la versione
fissata, aggiungere il suo plugin all'elenco `plugins` di `app.json`, eventualmente alzare
`minSdkVersion` (alcune vogliono 26 — ma alzarla esclude gli apparecchi più vecchi, quindi è una
decisione, non una riga di configurazione), e `npm run mobile:prebuild`.

---

## Appendice — l'emulatore, se proprio non hai un telefono

In Android Studio: **More Actions → Virtual Device Manager → Create Virtual Device**. Scegli
**Pixel 8**, poi l'immagine di sistema **API 36 — arm64-v8a** (scaricala se ha l'icona del
download, ~1,5 GB), poi **Finish**, poi il triangolo ▶ per avviarlo.

**Come capisci che è andata bene:** `adb devices` stampa una riga che comincia con `emulator-`
e finisce con `device`. Da lì in poi `npm run mobile:android` funziona identico.

La fotocamera dell'emulatore mostra una stanza finta in 3D: serve a vedere che la schermata di
scansione si apre, non a leggere un codice.
