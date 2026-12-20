/**
 * Che cosa compra davvero lo sweep, contro un'occhiata sola.
 *
 * ## La domanda del banco
 *
 * SCAN-SWEEP.md §«Banco di prova»: la scena è una **rotazione** — una striscia
 * larga (marca, nome, «COMPOSIZIONE …») che il mirino taglia in finestre
 * scorrevoli, ognuna con il suo leggero mosso. Giro della lattina e finestra che
 * scorre su una fascia sono lo stesso oggetto geometrico, e questo è ciò che
 * rende il numero onesto: niente 3-D, niente `tesseract`, solo l'aritmetica che
 * la catena vera esegue davvero (`bandCropOf`, `bucketOf`, `readingOrder`,
 * `mergeReadings` — gli stessi moduli che spediamo, importati da lì, non
 * re-implementati qui).
 *
 * Si misura un numero solo, due volte: **marca e nome recuperati**
 *
 *  - **X/N** con singola lettura a finestra piena: l'inquadratura chiude su un
 *    fotogramma, si legge tutto il ritaglio, niente unione;
 *  - **Y/N** con banda + bucket + merge: dodici fotogrammi del giro, quattro
 *    fette di tempo, tre più nitide per fetta, sei letture ordinate per angolo,
 *    unione per accordo.
 *
 * Il confrontatore è un template matcher che conosce il font (vedi la nota in
 * `bench/scene.ts`): è un lettore *migliore* di `tesseract`, non un suo modello.
 * Vale il rapporto fra le due colonne, non il valore assoluto — e vale la firma:
 * X è la fortuna della fase in cui il conto è caduto, Y è il giro.
 */
import { describe, expect, it } from "vitest";
import {
  makeRotationScene,
  readRegion,
  shootRotationFrames,
  type Pack,
  type RotationFrame,
  type RotationScene,
} from "./bench/scene.js";
import { bandCropOf } from "./band.js";
import {
  bucketOf,
  COLLECT_BUCKETS,
  KEEP_PER_BUCKET,
  readingOrder,
  READINGS_PER_SCAN,
} from "./useOcrScan.js";
import { COLLECT_WINDOW_MS } from "./scanPhase.js";
import { mergeReadings } from "./mergeReadings.js";
import { DETAIL_SIDE, sharpnessOf } from "./sharpness.js";
import type { Reading } from "./ocrContract.js";

/** Le stesse confezioni del banco della cattura, per confrontare i numeri. */
const PACKS: readonly Pack[] = [
  { brand: "PURINA", name: "SENSITIVE", brandCapHeight: 44, nameCapHeight: 18 },
  { brand: "MONGE", name: "STERILISED", brandCapHeight: 40, nameCapHeight: 17 },
  { brand: "ALMO", name: "HOLISTIC", brandCapHeight: 46, nameCapHeight: 19 },
  { brand: "SCHESIR", name: "CHICKEN", brandCapHeight: 38, nameCapHeight: 16 },
  { brand: "TRAINER", name: "NATURAL", brandCapHeight: 42, nameCapHeight: 18 },
  {
    brand: "EXCLUSION",
    name: "MEDITERRANEO",
    brandCapHeight: 36,
    nameCapHeight: 15,
  },
  { brand: "FARMINA", name: "VETLIFE", brandCapHeight: 44, nameCapHeight: 20 },
  { brand: "GOURMET", name: "GOLD", brandCapHeight: 40, nameCapHeight: 17 },
];

/**
 * Quattro fasi di avvio del giro per confezione: la fortuna di dove la finestra
 * si trova quando il conto cade sul fotogramma singolo. Sono scelte perché
 * **una** delle quattro allinea marca e nome davanti alla finestra piena — gli
 * altri giri partono che il nome è già a metà fuori. Un banco dove la baseline
 * perde sempre per costruzione non misura una differenza di protocollo, misura
 * le proprie coordinate.
 */
const STARTS = [0, 90, 170, 330] as const;

/**
 * Fotogrammi per giro: più dei dodici che il telefono campiona, perché il banco
 * deve poter *scartare*: la selezione per bucket ha senso solo se ci sono
 * pretendenti in eccesso, e quattro per fetta contro tre tenuti è la stessa
 * proporzione della raccolta vera (una ventina di candidati, dodici posti).
 */
const SWEEP_FRAMES = 16;

/** La griglia 64×64 che `sharpnessOf`consuma, a partire dalla finestra. */
function detailOf(picture: {
  readonly data: Float32Array;
  readonly width: number;
  readonly height: number;
}): readonly number[] {
  const grid = new Array<number>(DETAIL_SIDE * DETAIL_SIDE).fill(0);
  const counts = new Array<number>(DETAIL_SIDE * DETAIL_SIDE).fill(0);
  for (let row = 0; row < picture.height; row += 1) {
    const cellRow = Math.min(
      DETAIL_SIDE - 1,
      Math.floor((row * DETAIL_SIDE) / picture.height),
    );
    for (let column = 0; column < picture.width; column += 1) {
      const cell =
        cellRow * DETAIL_SIDE +
        Math.min(
          DETAIL_SIDE - 1,
          Math.floor((column * DETAIL_SIDE) / picture.width),
        );
      grid[cell] =
        (grid[cell] ?? 0) + (picture.data[row * picture.width + column] ?? 0);
      counts[cell] = (counts[cell] ?? 0) + 1;
    }
  }

  return grid.map((total, cell) => total / Math.max(1, counts[cell] ?? 1));
}

const recovered = (words: readonly string[], pack: Pack): boolean =>
  words.includes(pack.brand) && words.includes(pack.name);

/**
 * Il turno completo, e le sue due letture: X (una finestra, un fotogramma,
 * tutto il ritaglio) e Y (banda, bucket, unione). Stessi fotogrammi per le due
 * colonne — l'unica differenza è il protocollo.
 */
function trial(
  pack: Pack,
  start: number,
  seed: number,
): { readonly single: boolean; readonly sweep: boolean } {
  const scene: RotationScene = makeRotationScene(pack, seed);
  const frames: RotationFrame[] = shootRotationFrames(
    scene,
    SWEEP_FRAMES,
    start,
    seed,
  );

  // X: la finestra piena su un fotogramma solo — quello su cui il conto sarebbe
  // caduto, a metà giro. Nessun taglio, nessuna unione.
  const middle = frames[Math.floor(frames.length / 2)];
  const singleLook =
    middle === undefined
      ? null
      : readRegion(middle, scene, {
          x: 0,
          y: 0,
          width: scene.windowWidth,
          height: scene.windowHeight,
        });

  // Y: la catena che spedisce. Ogni fotogramma appartiene alla sua fetta di
  // tempo; la fetta tiene i tre più nitidi; le letture escono una per fetta.
  const buckets: { picture: RotationFrame; focus: number }[][] = Array.from(
    { length: COLLECT_BUCKETS },
    () => [],
  );
  frames.forEach((frame, index) => {
    const bucket =
      buckets[bucketOf((index * COLLECT_WINDOW_MS) / SWEEP_FRAMES)] ??
      buckets[0];
    if (bucket === undefined) return;
    bucket.push({
      picture: frame,
      focus: sharpnessOf(detailOf(frame.picture)),
    });
    bucket.sort((left, right) => right.focus - left.focus);
    if (bucket.length > KEEP_PER_BUCKET) bucket.pop();
  });
  // Il limite è quello del protocollo: i parametri non si copiati, importati.
  const chosen = readingOrder(buckets, READINGS_PER_SCAN).map(
    (entry) => entry.picture,
  );

  const readings: Reading[] = chosen.map((frame) =>
    readRegion(frame, scene, bandCropOf(scene.windowWidth, scene.windowHeight)),
  );

  return {
    single:
      singleLook !== null &&
      recovered(
        singleLook.words.map((w) => w.text),
        pack,
      ),
    sweep: recovered(
      mergeReadings(readings).words.map((word) => word.text),
      pack,
    ),
  };
}

describe("cosa compra il giro, contro un'occhiata sola", () => {
  it("banda + bucket + unione recuperano più confezioni della singola finestra", () => {
    let single = 0;
    let sweep = 0;
    const total = PACKS.length * STARTS.length;

    for (const pack of PACKS) {
      for (const [index, start] of STARTS.entries()) {
        const outcome = trial(pack, start, index + 1);
        if (outcome.single) single += 1;
        if (outcome.sweep) sweep += 1;
      }
    }

    // Il numero del rapporto, stampato dove chi esegue lo vede.
    console.log(
      [
        `sweep bench (${String(total)} giri: marca e nome recuperati)`,
        `  singola lettura, finestra piena: ${String(single)}/${String(total)}`,
        `  banda + bucket + unione:         ${String(sweep)}/${String(total)}`,
      ].join("\n"),
    );

    expect(sweep).toBeGreaterThan(single);
    /*
     * La guardia contro il regresso, non un obiettivo: mezza copertura è il
     * minimo sotto cui il protocollo a rotazione smette di essere vero su
     * questa scena sintetica — e il valore assoluto qui è proprietà del
     * template matcher, non di `tesseract` (nota in testa al file).
     */
    expect(sweep).toBeGreaterThanOrEqual(Math.ceil(total / 2));
    expect(single).toBeLessThanOrEqual(Math.ceil(total / 4));
  }, 120_000);
});
