/**
 * Quanto ci mette una lettura. Il numero che non avevamo.
 *
 * ## Perché esiste
 *
 * Il banco in `frontend/packages/business-logic/src/scan/capturePipeline.test.ts`
 * conta **quante** confezioni si riescono a leggere e non dice una parola su
 * **quanto** ci si mette: legge con un riconoscitore finto (un template matcher
 * che conosce il font), che è la cosa giusta per confrontare due pipeline e la
 * cosa sbagliata per cronometrare `tesseract`. Risultato: l'accuratezza è stata
 * ottimizzata due volte e il tempo non è mai stato misurato nemmeno una. Due
 * diagnosi sbagliate dopo, questo file.
 *
 * Qui gira **`tesseract.js` vero**, in Node, sulle stesse scene sintetiche del
 * banco, e stampa una tabella: millisecondi per lettura al variare della
 * dimensione del ritaglio e della modalità di segmentazione (`tessedit_pageseg_mode`).
 *
 * ## Come si lancia
 *
 * ```
 * npx tsx tools/ocrbench/run.mts            # il giro completo
 * npx tsx tools/ocrbench/run.mts --quick    # solo la modalità e la dimensione che spediamo
 * ```
 *
 * Non sta nella suite di unità e non entra in `npm run verify`: è una misura, e
 * una misura che dura un minuto dentro la CI di tutti è una tassa che nessuno
 * ha chiesto. Vive in `tools/` per lo stesso motivo per cui ci vive `stack`.
 *
 * ## Che cosa vale e che cosa no
 *
 *  - **Il tempo vale**, come ordine di grandezza e come confronto fra le righe:
 *    è `tesseract` vero sullo stesso wasm che gira nel browser, su immagini
 *    della stessa dimensione di quelle che la schermata produce.
 *  - **La macchina non è un telefono.** Qui c'è un Mac; un iPhone senza
 *    isolamento cross-origin gira su un thread solo e va parecchio più piano.
 *    Il rapporto fra le righe regge, il valore assoluto no: per quello servono i
 *    numeri che la schermata ora mostra sul dispositivo (`timings.ts`).
 *  - **L'accuratezza qui vale poco.** Le scene usano un font a matrice 5×7
 *    disegnato a mano per il banco: `tesseract` ci legge peggio che su una
 *    stampa vera. La colonna è stampata per onestà, non per deciderci qualcosa.
 *
 * ## Il numero che salta all'occhio
 *
 * La finestra del mirino è circa 590×390 pixel di sensore e l'ingrandimento è
 * limitato a 2×: **sopra 1174 il lato richiesto non cambia più l'immagine**.
 * 1400 e 1600 producono lo stesso identico ritaglio di 1174×782, e «siamo
 * passati a 1600» non ha mai voluto dire 1600.
 */
import { tmpdir } from "node:os";
import { createWorker } from "tesseract.js";
import {
  makeScene,
  newCapture,
  shootFrame,
  type Pack,
  type Picture,
} from "../../frontend/packages/business-logic/src/scan/bench/scene.js";
import {
  GLYPHS,
  GLYPH_HEIGHT,
  GLYPH_WIDTH,
} from "../../frontend/packages/business-logic/src/scan/bench/font.js";
import { greyPng } from "./png.mjs";

/** Le stesse confezioni del banco di legibilità, con la riga piccola che conta. */
const PACKS: readonly Pack[] = [
  { brand: "PURINA", name: "SENSITIVE", brandCapHeight: 44, nameCapHeight: 18 },
  { brand: "MONGE", name: "STERILISED", brandCapHeight: 40, nameCapHeight: 17 },
  { brand: "TRAINER", name: "NATURAL", brandCapHeight: 42, nameCapHeight: 18 },
  { brand: "GOURMET", name: "GOLD", brandCapHeight: 40, nameCapHeight: 17 },
];

/** Il lato richiesto al ritaglio. 1600 è quello che spediamo; sopra 1174 non cambia nulla. */
const SIDES: readonly number[] = [800, 1100, 1600];

/**
 * Le modalità di segmentazione provate.
 *
 * 3 è il valore predefinito di `tesseract` e analizza la struttura di una
 * pagina — colonne, paragrafi, blocchi — su quella che è una scatola con due
 * righe di testo. 6 la tratta come un blocco uniforme, 11 e 12 come testo
 * sparso: sulla carta sono molto più rapide, e il banco dice di quanto.
 */
const MODES: readonly string[] = ["3", "6", "11", "12"];

/** Dove sta il modello italiano installato, così niente scende da una rete. */
const LANG_PATH = new URL(
  "../../node_modules/@tesseract.js-data/ita/4.0.0_best_int",
  import.meta.url,
).pathname;

const quick = process.argv.includes("--quick");

/**
 * Un'etichetta fitta, che è il caso che costa.
 *
 * Le scene del banco hanno due righe di stampa su una scatola pulita, e
 * `tesseract` le sbriga in poche decine di millisecondi: un numero vero e poco
 * utile, perché nessuna confezione è così. Una confezione vera porta
 * composizione, costituenti analitici e claim, e il tempo di riconoscimento
 * cresce **con la quantità di testo**, non con i pixel. Questa riga è il tetto
 * onesto: la stessa finestra, piena di stampa piccola.
 */
function cluttered(width: number, height: number, lines: number): Float32Array {
  let state = 20_250_101;
  const next = (): number => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;

    return state / 4_294_967_296;
  };
  const data = new Float32Array(width * height);
  for (let at = 0; at < data.length; at += 1) data[at] = 170 + next() * 20;

  const words = [
    "PURINA",
    "SENSITIVE",
    "POLLO",
    "RISO",
    "PROTEINE",
    "GREZZE",
    "CENERI",
    "UMIDITA",
    "VITAMINA",
    "OMEGA",
    "CARNI",
    "DERIVATI",
    "MINERALI",
    "FIBRA",
    "GRASSI",
    "TAURINA",
    "ADULT",
    "STERILISED",
    "CROCCHETTE",
  ];
  const rowHeight = Math.floor(height / (lines + 2));
  for (let line = 0; line < lines; line += 1) {
    const scale = Math.max(8, Math.floor(rowHeight * 0.55)) / GLYPH_HEIGHT;
    let x = 20 + Math.floor(next() * 40);
    const y = rowHeight * (line + 1);
    while (x < width - 60) {
      const word = words[Math.floor(next() * words.length)] ?? "";
      for (const character of word) {
        const glyph = GLYPHS.get(character);
        if (glyph !== undefined) {
          for (let gy = 0; gy < GLYPH_HEIGHT; gy += 1) {
            for (let gx = 0; gx < GLYPH_WIDTH; gx += 1) {
              if (glyph[gy * GLYPH_WIDTH + gx] !== true) continue;
              for (let py = 0; py < Math.ceil(scale); py += 1) {
                for (let px = 0; px < Math.ceil(scale); px += 1) {
                  const ix = Math.round(x + gx * scale + px);
                  const iy = Math.round(y + gy * scale + py);
                  if (ix < 0 || iy < 0 || ix >= width || iy >= height) continue;
                  data[iy * width + ix] = 40;
                }
              }
            }
          }
        }
        x += Math.round((GLYPH_WIDTH + 1) * scale);
      }
      x += Math.round(3 * scale);
    }
  }

  return data;
}

function pngOf(picture: Picture): Uint8Array {
  return greyPng(picture.data, picture.width, picture.height);
}

async function main(): Promise<void> {
  const images = new Map<number, readonly Uint8Array[]>();
  for (const side of SIDES) {
    const list = PACKS.map((pack, index) => {
      const seed = 11 + index * 7;
      const scene = makeScene(pack, seed);
      // Sfocatura 2: una mano che si è appena fermata, come nel banco accanto.
      const frame = shootFrame(scene, seed, 2);

      return pngOf(newCapture(frame, "none", side).picture);
    });
    images.set(side, list);
  }

  const first = images.get(SIDES[0] ?? 0)?.[0];
  console.log(
    `banco dei tempi — ${String(PACKS.length)} confezioni per riga, tesseract.js vero, Node`,
  );
  for (const side of SIDES) {
    const list = images.get(side) ?? [];
    console.log(
      `  lato richiesto ${String(side)}: ${String(list.length)} immagini`,
    );
  }
  if (first === undefined) throw new Error("nessuna immagine generata");

  const startedPrepare = performance.now();
  const worker = await createWorker("ita", 1, {
    langPath: LANG_PATH,
    gzip: true,
    // Altrimenti `tesseract` scompatta il modello **nella cartella corrente**,
    // cioè nella radice del repository: un file da venti megabyte che il primo
    // `git add -A` si porta dentro.
    cachePath: tmpdir(),
  });
  console.log(
    `preparazione del motore (Node, modello su disco): ${String(Math.round(performance.now() - startedPrepare))} ms`,
  );

  for (const mode of quick ? ["3"] : MODES) {
    await worker.setParameters({
      tessedit_pageseg_mode: mode as unknown as never,
    });
    for (const side of quick ? [1600] : SIDES) {
      const list = images.get(side) ?? [];
      const times: number[] = [];
      let recovered = 0;
      for (const [index, image] of list.entries()) {
        const started = performance.now();
        const result = await worker.recognize(image);
        times.push(performance.now() - started);
        const pack = PACKS[index];
        if (pack === undefined) continue;
        const text = result.data.text
          .toUpperCase()
          .replace(/[^A-Z0-9\s]/g, " ");
        if (text.includes(pack.brand) && text.includes(pack.name))
          recovered += 1;
      }
      const mean = Math.round(
        times.reduce((total, value) => total + value, 0) /
          Math.max(1, times.length),
      );
      const worst = Math.round(Math.max(...times));
      console.log(
        `  psm ${mode.padStart(2)} · lato ${String(side).padStart(4)}: media ${String(mean).padStart(5)} ms · peggiore ${String(worst).padStart(5)} ms · ${String(recovered)}/${String(list.length)} lette`,
      );
    }
  }

  /*
   * E il tetto: la stessa finestra piena di stampa. È questo il numero da
   * confrontare con la scadenza di lettura, non quello delle due righe.
   */
  for (const lines of [6, 14]) {
    const image = greyPng(cluttered(1174, 782, lines), 1174, 782);
    await worker.setParameters({
      tessedit_pageseg_mode: "3" as unknown as never,
    });
    const started = performance.now();
    await worker.recognize(image);
    console.log(
      `  etichetta fitta · 1174×782 · ${String(lines).padStart(2)} righe di stampa: ${String(Math.round(performance.now() - started))} ms`,
    );
  }

  await worker.terminate();
}

await main();
