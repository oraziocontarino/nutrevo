/**
 * Is this brand really on the box, or did the model remember it?
 *
 * The refinement exists because an optical reader makes letter-shaped mistakes:
 * `0` for `O`, `l` for `I`, `rn` for `m`. Correcting those is exactly what we want
 * the model for. What we do not want, and what the same model will do just as
 * readily, is **recognition**: three faded characters and a cat on the packaging
 * are enough for it to answer a brand that exists in the world but not on this
 * pack. The reader cannot tell the two apart — both arrive as «what the camera
 * saw» — so the difference has to be decided here, before either reaches them.
 *
 * The rule is simple enough to state in one line: **every word of the answer has
 * to be a near miss of a word that was actually read.** A correction stays inside
 * that rule by construction, because a correction changes letters and keeps words.
 * A recollection breaks it, because it brings in a word nobody read.
 *
 * Two deliberate details:
 *
 *  - **Confusable characters are normalised before anything is measured.** `0NE`
 *    and `One` are the same word misread, and spending the edit budget on that
 *    would leave none for the mistake we are actually trying to forgive.
 *  - **The budget is a fraction of the word and is capped.** It has to grow with
 *    length — a fifteen letter word misread in two places is still the same word —
 *    but a budget that grows without a ceiling eventually lets any long word match
 *    any other, which is the failure this whole function exists to prevent.
 *
 * Pure, and tested as such: no model, no network, no clock.
 */

/** Characters an optical reader swaps for one another, mapped onto one spelling. */
const CONFUSABLE: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  l: "i",
  "|": "i",
  "5": "s",
  "8": "b",
  "2": "z",
  "6": "g",
};

/** One word, with the confusable characters folded onto one spelling. */
function fold(word: string): string {
  let folded = "";
  for (const character of word) {
    folded += CONFUSABLE[character] ?? character;
  }

  return folded;
}

/**
 * The words of a text, reduced to what they have in common with their own
 * misreadings.
 *
 * Lower case, accents dropped, and **anything that is not a letter or a digit is a
 * separator** — `ALMO-NATURE,` is two words, not one long one, because that is what
 * a reader sees and what a label prints. Then `l` folds onto `i`, `0` onto `o` and
 * the rest, so that `PURlNA` and `PURINA` meet in the middle.
 */
function wordsOf(text: string): readonly string[] {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      // Combining marks: an accent is never something the reader typed.
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((word) => word.length > 0)
      .map(fold)
  );
}

/**
 * Levenshtein distance, stopped as soon as it passes `budget`.
 *
 * The early exit is not an optimisation worth much on words this short; it is here
 * because it makes the intent of the caller readable at the call site — we never
 * care how far apart two words are, only whether they are close enough.
 */
function withinDistance(a: string, b: string, budget: number): boolean {
  if (Math.abs(a.length - b.length) > budget) return false;

  let previous = Array.from({ length: b.length + 1 }, (_unused, i) => i);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i, ...Array.from<number>({ length: b.length }).fill(0)];

    for (let j = 1; j <= b.length; j += 1) {
      const substitution =
        (previous[j - 1] ?? Number.MAX_SAFE_INTEGER) +
        (a[i - 1] === b[j - 1] ? 0 : 1);
      const deletion = (previous[j] ?? Number.MAX_SAFE_INTEGER) + 1;
      const insertion = (current[j - 1] ?? Number.MAX_SAFE_INTEGER) + 1;
      current[j] = Math.min(substitution, deletion, insertion);
    }

    // Every cell of this row is already past the budget: no completion can come back.
    if (Math.min(...current) > budget) return false;
    previous = current;
  }

  return (previous[b.length] ?? Number.MAX_SAFE_INTEGER) <= budget;
}

/**
 * How wrong one word is allowed to be.
 *
 * A quarter of its letters, never more than three. Short words get nothing, and
 * that is on purpose: after normalisation a three letter word that is still wrong
 * is a different word, not a misreading of this one.
 */
const MAX_EDIT_BUDGET = 3;

function budgetFor(word: string): number {
  return Math.min(MAX_EDIT_BUDGET, Math.floor(word.length / 4));
}

/**
 * Whether every word of `candidate` was really read in `text`.
 *
 * An empty candidate is **not** grounded. It would otherwise pass trivially — there
 * is no word in it to fail — and «the model proposed nothing» must travel as `null`
 * and not as an empty string that something downstream shows as a brand.
 */
export function isGroundedIn(candidate: string, text: string): boolean {
  const wanted = wordsOf(candidate);
  if (wanted.length === 0) return false;

  const read = wordsOf(text);
  if (read.length === 0) return false;

  return wanted.every((word) => {
    const budget = budgetFor(word);
    return read.some((seen) => withinDistance(word, seen, budget));
  });
}
