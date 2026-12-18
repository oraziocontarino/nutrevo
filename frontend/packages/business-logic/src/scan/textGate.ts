/**
 * The second guard: is this reading worth paying a refinement for?
 *
 * The frame gate upstream decides whether a picture is worth *reading*; the
 * reading itself runs on the device and is free. This one stands in front of the
 * only thing that costs money, and it answers one question: could this text buy an
 * answer better than the one we already have?
 *
 * Two refusals, and they are the two the brief named:
 *
 *  - **Too poor.** A brand and a product name do not fit in a handful of
 *    characters or in a single word. A reading under the floor cannot produce
 *    either, so sending it buys a refusal at full price — the same reasoning that
 *    keeps step 5 of the barcode chain from calling the model when the crop has no
 *    composition in it.
 *  - **Not substantially new.** The same box, read again, is the same box. A
 *    reading that differs from the last one we sent by a comma, by whitespace or
 *    by capitalisation has nothing in it we have not already paid to have tidied.
 *
 * «Substantially» is defined here, deliberately, as **at least one word that was
 * not in the previous reading**. The alternative — a percentage of changed
 * characters — sounds more careful and is worse: an optical reader re-reading an
 * unmoved box flips two or three characters at random every frame, so any
 * character-level measure drifts above any threshold eventually and the guard
 * quietly stops guarding. Words are stable where characters are not.
 *
 * A consequence worth stating, because it is a decision and not an accident: a
 * reading that is a **subset** of the last one is refused. The framing slipped and
 * we now know less; paying again to learn less is the worst trade available.
 */
import { MIN_SCAN_TEXT_LENGTH } from "@nutrevo/contracts";

/** The least distinct words a reading must hold to name a product at all. */
export const MIN_SCAN_TEXT_WORDS = 2;

/**
 * One word, reduced to what makes two spellings the same word: lower case,
 * accents dropped, anything that is not a letter or a digit treated as a
 * separator and squeezed out.
 *
 * That is exactly what makes «the same text plus a comma» the same text. Exported
 * because `mergeReadings.ts` has to agree with this file on what a word is: two
 * normalisations would be two answers to «have we already paid for this», and the
 * cheaper one would win silently.
 *
 * Returns the empty string for a token with no letters or digits in it at all,
 * which every caller treats as «not a word».
 */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * The words of a reading, as this file compares them.
 */
export function wordsOf(text: string): ReadonlySet<string> {
  return new Set(
    text
      .split(/\s+/)
      .flatMap((chunk) =>
        chunk
          .toLowerCase()
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .replace(/[^a-z0-9]+/g, " ")
          .split(" "),
      )
      .filter((word) => word.length > 0),
  );
}

/**
 * Why a reading was refused, when it was.
 *
 * One key per rule, and the keys are the rules: a reading that names fewer than
 * `MIN_SCAN_TEXT_WORDS` distinct words, one whose words together weigh less than
 * `MIN_SCAN_TEXT_LENGTH` letters, and one that holds nothing the last paid
 * reading did not already hold.
 *
 * They exist because «unreadable» was, on a phone we could not see, three
 * different situations wearing one word — and telling them apart is the whole
 * point of the diagnostics panel.
 */
export type RefineRefusal = "too_few_words" | "too_light" | "nothing_new";

/** The verdict, with the rule that decided it. */
export type RefineVerdict =
  | { readonly worth: true }
  | { readonly worth: false; readonly reason: RefineRefusal };

/**
 * Whether this reading should be sent for refinement, and on what grounds.
 *
 * `lastSent` is the last reading that was actually sent — not the last one that
 * was read. Comparing against what was sent is what makes a burst of rejected
 * frames free: twenty readings of the same box all measure themselves against the
 * one that was paid for, and none of them is new.
 *
 * The order of the three refusals is the order of the rules and is not an
 * accident: a one-word reading is refused as one word even when it is also too
 * light, because that is the sentence that describes what happened.
 */
export function refineVerdict(
  text: string,
  lastSent: string | null,
): RefineVerdict {
  const words = wordsOf(text);

  if (words.size < MIN_SCAN_TEXT_WORDS) {
    return { worth: false, reason: "too_few_words" };
  }

  // Measured on the letters, not on the raw string: a reading padded out with
  // newlines and punctuation is not a longer reading.
  const weight = [...words].reduce((total, word) => total + word.length, 0);
  if (weight < MIN_SCAN_TEXT_LENGTH) {
    return { worth: false, reason: "too_light" };
  }

  if (lastSent === null) return { worth: true };

  const already = wordsOf(lastSent);
  const gained = [...words].some((word) => !already.has(word));

  return gained ? { worth: true } : { worth: false, reason: "nothing_new" };
}

/**
 * The same question, when the caller only wants the answer.
 *
 * Kept as its own name because most callers have nothing to do with a reason,
 * and `if (!refineVerdict(t, l).worth)` reads worse than this at the one place
 * in `useOcrScan` where the decision is taken.
 */
export function isWorthRefining(
  text: string,
  lastSent: string | null,
): boolean {
  return refineVerdict(text, lastSent).worth;
}
