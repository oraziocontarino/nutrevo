---
name: nutrevo-design-system
description: Usa in Nutrevo quando tocchi file sotto frontend/packages/design-system/ o quando ti serve un componente di interfaccia per il web o per il mobile. Dice che i token sono la sorgente unica di colori, spaziature, raggi, tipografia, ombre e durate, consumati dal web come variabili CSS generate in web/theme.css e dal mobile come oggetti TypeScript in StyleSheet.create, come si stilano i componenti react-aria-components agganciandosi ai loro attributi di stato come data-pressed, data-focus-visible, data-disabled e data-invalid, la parita di nomi fra web/ e mobile/, l'inventario minimo da Button e TextField fino a ScoreGauge, CriterionRow, ScaleBar, AdditiveCard, RankingRow e BarcodeScanner, il fatto che ogni componente riceve primitive e mai oggetti di dominio, le regole di accessibilita su nome accessibile, contrasto e stato mai comunicato col solo colore, e i divieti, dal div onClick alle librerie di componenti gia vestite agli import di api-client, business-logic o contracts.
---

# Nutrevo — design system

## La regola, in tre righe
1. **I token sono la sorgente unica.** Un colore o una spaziatura non si scrive due volte: sta in `tokens/`, e le due piattaforme lo consumano — il web come variabile CSS generata, il mobile come oggetto TypeScript.
2. **Il comportamento lo mette react-aria-components, lo stile lo mettiamo noi.** Fuoco, tastiera, ARIA e stati vengono dalla libreria; noi ci agganciamo ai suoi attributi di stato.
3. **Il design system non conosce i dati.** Nessun import di `@nutrevo/api-client`, di `@nutrevo/business-logic` **né di `@nutrevo/contracts`** (sono tre lint): tutto entra per proprietà, tutto esce come evento. Il divieto sui contratti sorprende, ed è il più importante dei tre: un componente che accetta un `Evaluation` non si può più riusare, non si può provare senza costruire un oggetto di dominio valido, e cambia ogni volta che cambia il contratto. `ScoreGauge` prende `score: number`, `grade: "A" | "B" | "C" | "D" | "E"` e `bandLabel: string` (la fascia verbale già tradotta), non una valutazione; `ScaleBar` prende `bands`, `value`, `min`, `max`, **non un `CriterionScore`**.

## Come sono fatti i pezzi

```
src/tokens/       colors.ts · space.ts · radius.ts · typography.ts · shadows.ts · motion.ts · index.ts
                  TypeScript puro: nessun import di React, di CSS o di React Native
src/tokens/css.ts emette le variabili CSS dai token → src/web/theme.css
src/web/          PascalCase.tsx + PascalCase.css, uno per componente · index.ts di riesportazioni
src/mobile/       PascalCase.tsx con StyleSheet.create, uno per componente · index.ts di riesportazioni
```

Tre punti d'ingresso: `@nutrevo/design-system/tokens`, `…/web`, `…/mobile`. `web/` non importa `mobile/` e viceversa: quello che hanno in comune sta nei token.

## I token
Nomi **semantici**, non letterali: `color.surface`, `color.textMuted`, `color.grade.a`, `space.md`, `motion.fast` — non `blue500`. Chi legge il componente capisce a cosa serve il valore.

**Chiaro e scuro sono due insiemi di valori sugli stessi nomi** (`lightTheme` e `darkTheme` in `tokens/colors.ts`): nessun nome esiste in un tema solo, o il contrasto salta in uno dei due.

- **Web:** `npm run tokens:css -w @nutrevo/design-system` scrive `src/web/theme.css` con `:root { --nv-color-surface: … }` e `[data-theme="dark"] { … }`. È un **file generato** (`/* @generated */` in testa): non si corregge a mano, si cambia il token e si rigenera. I CSS dei componenti usano solo `var(--nv-…)`, mai un esadecimale.
- **Mobile:** `useTheme()` (da `mobile/ThemeProvider.tsx`) dà l'oggetto del tema attivo. Quello che non dipende dal tema (spaziature, raggi, tipografia) sta in `StyleSheet.create`; i colori arrivano dal tema. Nessun colore scritto a mano nel foglio di stile.

## I componenti web sono react-aria-components
Si parte sempre dal componente di RAC (`<Button>`, `<TextField>`, `<Select>`…) e si aggiunge solo lo stile, agganciato agli **attributi di stato** che RAC espone:

| Attributo | Quando |
|---|---|
| `[data-pressed]` | premuto, mouse o tastiera |
| `[data-hovered]` | solo web; sul mobile non esiste, ed è una differenza da documentare |
| `[data-focus-visible]` | fuoco da tastiera — **l'unico modo** per disegnare l'anello di fuoco |
| `[data-disabled]` | disabilitato |
| `[data-selected]` | voce di `ListBox`, `Tabs`, `Radio`, `Switch` |
| `[data-invalid]` | campo non valido secondo RAC |

**Vietato:** `<div onClick>` al posto di un bottone; `tabIndex` messo a mano; `:focus` o `:focus-within` per lo stato del fuoco (si usa `[data-focus-visible]`); `role` e `aria-*` scritti a mano dove RAC li mette già; librerie di componenti già vestite (MUI, Chakra, shadcn, Ant).

## Web e mobile si somigliano
**Stessi nomi e, dove la piattaforma lo consente, stesse proprietà.** Chi legge il codice di una app riconosce l'altra: `<Button variant="primary" isDisabled onPress={…}>` si scrive uguale di qua e di là.

Quando la piattaforma impone una differenza — l'hover che sul mobile non c'è, `onPress` di RAC contro `onPress` di `Pressable`, il `Dialog` che sul mobile è un foglio modale — **la differenza si documenta in testa al componente** con un commento di due righe. Non si nasconde dietro un nome diverso e non si finge che non esista.

## Niente dati, niente testo
- Un componente **riceve tutto per proprietà** ed emette eventi: non chiama hook di rete, non legge lo store, non importa un tipo di dominio.
- **Nessuna etichetta scritta dentro**: niente `"Annulla"`, `"Caricamento…"`, `"Nessun risultato"` nel codice del componente. Le stringhe arrivano per proprietà, anche quelle di accessibilità.

## Inventario minimo
Lo stesso su entrambe le piattaforme: `Button`, `TextField`, `TextArea`, `SearchField`, `Select`, `Checkbox`, `RadioGroup` + `Radio`, `Switch`, `Dialog`, `Card`, `Badge`, `Tag`, `Spinner`, `Skeleton`, `EmptyState`, `Alert`, `Tabs`, `ListBox` + `ListBoxItem`, `FormField` (etichetta + descrizione + errore, è lui a legare i tre con gli `id` giusti), `BarcodeScanner`.

`BarcodeScanner` è l'unico componente la cui differenza di piattaforma arriva fino all'implementazione: stesso nome e stesse proprietà (`onDetected(barcode: string)`), `expo-camera` sul mobile, `BarcodeDetector` con ripiego sul caricamento di un'immagine sul web. Si documenta in testa a entrambi i file.

Un componente che esiste solo di qua o solo di là va motivato nel rapporto: la regola è che l'inventario resti uguale.

## I componenti di dominio (senza dominio dentro)
Portano un nome del dominio ma non ne conoscono le regole: ricevono numeri e stringhe già pronti. Voto, livello e soglie li decide `contracts/src/domain/`, non il componente: qui dentro **nessuna soglia scritta a mano**.

```ts
type Grade = "A" | "B" | "C" | "D" | "E";

type ScoreGaugeProps = {
  score: number; grade: Grade;             // 0–100 intero, voto già calcolato altrove
  bandLabel: string;                       // fascia verbale già tradotta: "Buono"
  accessibleLabel: string;                 // "Punteggio 72 su 100, buono" — lo scrive l'app
  size?: "sm" | "md" | "lg" };

type Band = { from: number; to: number; level: "good" | "moderate" | "bad" };

type ScaleBarProps = {                     // barra a fasce con indicatore e soglie
  bands: Band[]; value: number; min: number; max: number;
  openEnded?: boolean;                     // disegna "800+" all'estremo destro
  valueLabel: string; accessibleLabel: string;  // "819 kcal", già formattato dall'app
};

type CriterionRowProps = {                 // riga espandibile: valore, unità, pallino, etichetta
  label: string; valueLabel: string;       // già tradotti e formattati
  level: "good" | "moderate" | "bad"; levelLabel: string;
  direction: "positive" | "negative"; scale?: ScaleBarProps;  // primitive, non un CriterionScore
  isExpanded?: boolean; onExpandedChange?: (v: boolean) => void };

type AdditiveCardProps = { code: string; name: string; categoryLabel: string;
  risk: "none" | "limited" | "moderate" | "high"; riskLabel: string;
  description: string; sources?: { label: string; url: string }[] };

type RankingRowProps = { position: number; name: string; brand: string;
  score: number; grade: Grade; bandLabel: string; imageUrl?: string; onPress?: () => void };

type IngredientItem = { id: string; name: string;
  percentage?: number | null;              // null = non dichiarata
  flag?: "positive" | "neutral" | "warning";
  flagLabel?: string };                    // il testo della segnalazione lo mette l'app

type IngredientListProps = { items: IngredientItem[]; emptyLabel: string; ordered?: boolean };
```

`ordered` vale `true` per difetto: la ricetta è un elenco **in ordine**, e l'ordine è informazione.

## Accessibilità
- Ogni componente interattivo ha un **nome accessibile**: o un figlio testuale, o `aria-label` per proprietà. Un bottone con la sola icona senza etichetta non passa la revisione.
- Contrasto **4.5:1** sul testo, in entrambi i temi. I colori dei voti si verificano su chiaro **e** su scuro.
- **Lo stato non si comunica solo con il colore.** La barra a fasce porta **sempre** scritti il valore misurato e l'etichetta verbale del livello, non solo il pallino colorato; il voto A–E ha sempre lettera e fascia verbale accanto al colore; `Alert` ha l'icona e il testo oltre al colore; un campo non valido ha il messaggio, non solo il bordo rosso.
- `ScoreGauge` **non è mai solo un cerchio colorato**: dentro ci sono il numero e la lettera, e la radice porta `accessibleLabel`.

## Errori tipici
| Sintomo | Causa quasi sempre |
|---|---|
| L'anello di fuoco appare anche col mouse | stile scritto su `:focus` invece che su `[data-focus-visible]` |
| Un colore è giusto sul chiaro e illeggibile sullo scuro | valore esadecimale nel CSS del componente invece di `var(--nv-…)` |
| `theme.css` non combacia coi token | toccati i token senza rilanciare `npm run tokens:css` — oppure corretto a mano il generato |
| Il componente mobile ha proprietà diverse dal gemello web | differenza non imposta dalla piattaforma: allinea i nomi |
| Il lint si lamenta di un import | il componente sta chiamando `api-client`, `business-logic` o `contracts`: quei dati arrivano per proprietà, come primitive |
| Il voto si capisce solo guardando il colore | manca la lettera o la fascia verbale accanto al colore |
| Il componente cambia a ogni cambio di contratto | riceve un `CriterionScore` o un `Additive` invece di primitive |
| Una soglia è sbagliata solo nell'interfaccia | soglia scritta a mano nel componente invece di arrivare per proprietà da `scoring.ts` |

## Prima di dire «fatto»
- `npm run typecheck` e `npm run lint` verdi;
- nessun import vietato (`@nutrevo/api-client`, `@nutrevo/business-logic`, `@nutrevo/contracts`, librerie di componenti vestite);
- il componente c'è in **entrambe** le piattaforme con lo stesso nome, o la differenza è motivata;
- `theme.css` rigenerato se hai toccato i token, e committato;
- nessuna stringa visibile all'utente scritta dentro un componente.
