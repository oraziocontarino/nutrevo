/**
 * A grey picture, as a PNG, for the only reader that counts.
 *
 * The legibility bench next door reads its pictures with a template matcher that
 * knows the font: fine for comparing two pipelines, useless for asking how long
 * `tesseract` takes, which is the question nobody had ever asked. Real
 * `tesseract` wants a real image file, so this encodes one — eight bit
 * greyscale, no filtering, `zlib` out of Node.
 *
 * Thirty lines rather than a dependency: a PNG with one colour type and one
 * filter is a header, a `deflate` and two checksums, and a new package in a
 * monorepo is a decision somebody has to carry for ever.
 *
 * Sta in `tools/` e non accanto alla scena che disegna: `business-logic` non
 * conosce Node — il suo `tsconfig.json` dichiara `"types": []` apposta — e un
 * `Buffer` dentro quel pacchetto sarebbe una porta aperta su un'API che sul
 * telefono non esiste. Il banco è un attrezzo, e gli attrezzi stanno qui.
 *
 * Used by the bench only. Nothing that ships imports it.
 */
import { deflateSync } from "node:zlib";

const CRC_TABLE: Int32Array = (() => {
  const table = new Int32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) === 1 ? 0xed_b8_83_20 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }

  return table;
})();

function crc32(bytes: Buffer): number {
  let value = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    value = (CRC_TABLE[(value ^ byte) & 0xff] ?? 0) ^ (value >>> 8);
  }

  return (value ^ 0xff_ff_ff_ff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));

  return Buffer.concat([length, body, checksum]);
}

/** An eight bit greyscale PNG of `data`, which is luma from 0 to 255. */
export function greyPng(
  data: ArrayLike<number>,
  width: number,
  height: number,
): Buffer {
  const raw = Buffer.alloc((width + 1) * height);
  for (let row = 0; row < height; row += 1) {
    // The filter byte: 0, «none». Filtering would make the file smaller and the
    // encoder longer, and this file never leaves the machine that wrote it.
    raw[row * (width + 1)] = 0;
    for (let column = 0; column < width; column += 1) {
      const value = Math.round(data[row * width + column] ?? 0);
      raw[row * (width + 1) + 1 + column] = Math.max(0, Math.min(255, value));
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 0; // colour type: greyscale

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
