/**
 * Putting several readings of the same pack together.
 *
 * Before this, the hook read one frame and sent whatever came back. A recogniser
 * pointed at a curved, shiny box returns a different handful of mistakes every
 * time, and taking the last one that happened to arrive is a coin toss. What two
 * readings **agree** on is worth more than what one of them was confident about,
 * and that is the whole rule this file encodes.
 */
import { describe, expect, it } from "vitest";
import { MIN_MERGED_WORD_SCORE, mergeReadings } from "./mergeReadings.js";
import type { Reading } from "./ocrContract.js";

/** A reading, written the short way: `word@confidence`. */
const reading = (...words: readonly string[]): Reading => ({
  text: words.map((word) => word.split("@")[0] ?? "").join(" "),
  words: words.map((word) => {
    const [text = "", confidence = "0"] = word.split("@");

    return { text, confidence: Number(confidence) };
  }),
});

describe("mergeReadings", () => {
  it("keeps a word two readings agree on and drops the same word read once", () => {
    // The rule, at its sharpest: 40 out of 100 is not enough on its own and is
    // enough twice. Agreement is evidence; a single confident guess is not.
    const once = mergeReadings([reading("PURINA@40")]);
    const twice = mergeReadings([reading("PURINA@40"), reading("PURINA@40")]);

    expect(once.words).toHaveLength(0);
    expect(twice.words.map((word) => word.text)).toEqual(["PURINA"]);
    expect(twice.words.at(0)?.score).toBeCloseTo(0.8);
  });

  it("ranks a word seen twice above a word seen once that was surer", () => {
    const merged = mergeReadings([
      reading("PURINA@55", "XQZK@95"),
      reading("PURINA@55"),
    ]);

    const purina = merged.words.find((word) => word.text === "PURINA");
    const noise = merged.words.find((word) => word.text === "XQZK");
    expect(purina?.score ?? 0).toBeGreaterThan(noise?.score ?? 0);
  });

  it("treats punctuation and case as the same word, and keeps the surest spelling", () => {
    const merged = mergeReadings([reading("purina,@60"), reading("PURINA@80")]);

    expect(merged.words).toHaveLength(1);
    expect(merged.words.at(0)?.text).toBe("PURINA");
    expect(merged.words.at(0)?.score).toBeCloseTo(1.4);
  });

  it("writes the text in the order the words were first read", () => {
    const merged = mergeReadings([
      reading("PURINA@90", "ONE@90"),
      reading("ONE@90", "ADULT@90"),
    ]);

    expect(merged.text).toBe("PURINA ONE ADULT");
  });

  it("is worth exactly nothing when there is nothing to merge", () => {
    expect(mergeReadings([]).text).toBe("");
    expect(mergeReadings([reading()]).words).toHaveLength(0);
  });

  it("states the floor it uses, so the hook does not guess it", () => {
    expect(MIN_MERGED_WORD_SCORE).toBeGreaterThan(0);
    expect(MIN_MERGED_WORD_SCORE).toBeLessThan(1);
  });
});
