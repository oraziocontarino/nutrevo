/**
 * The guard that keeps a made up brand off the screen.
 *
 * A model asked to tidy up `PURlNA 0NE` should answer `Purina One`, and that is a
 * correction worth having. The same model asked to tidy up three faded characters
 * will happily answer a brand that exists in the world and not on this box, and the
 * reader has no way at all to tell the two apart: both arrive wearing the camera's
 * authority. So the answer is checked against the text it came from before anybody
 * sees it.
 */
import { describe, expect, it } from "vitest";
import { isGroundedIn } from "./grounding.js";

describe("isGroundedIn", () => {
  it("accepts a correction of the letters an optical reader gets wrong", () => {
    // Zero for O, lower L for I: the two classic misreadings of a shiny pack.
    expect(isGroundedIn("Purina One", "PURlNA 0NE crocchette gatto")).toBe(
      true,
    );
    expect(isGroundedIn("Adult", "ADUIT CHICKEN 1,5 kg")).toBe(true);
  });

  it("accepts a reading that is already right", () => {
    expect(isGroundedIn("Monge", "MONGE BWILD ADULT salmone")).toBe(true);
  });

  it("refuses a brand that is nowhere in the text", () => {
    // Nothing in this reading is within a misreading of «Royal Canin». A model that
    // answers it has recognised a pack it has seen elsewhere, not this one.
    expect(
      isGroundedIn("Royal Canin", "crocchette per gatto adulto 1,5 kg"),
    ).toBe(false);
  });

  it("refuses a brand built out of one matching word and one invented one", () => {
    // The dangerous shape: half of it is really there, which is what makes the
    // other half believable.
    expect(isGroundedIn("Purina Pro Plan", "PURlNA crocchette gatto")).toBe(
      false,
    );
  });

  it("refuses an empty candidate, which grounds in anything", () => {
    expect(isGroundedIn("", "PURlNA 0NE")).toBe(false);
    expect(isGroundedIn("   ", "PURlNA 0NE")).toBe(false);
  });

  it("does not let a long invention hide behind a loose distance", () => {
    // Distance grows with length, so a cap that is a fraction of the word would let
    // a long word match a different long word. It must not.
    expect(isGroundedIn("Hypoallergenic", "ippopotamo marino")).toBe(false);
  });

  it("ignores punctuation and accents, which no reader typed", () => {
    expect(isGroundedIn("Almo Nature", "ALMO-NATURE, Holistic")).toBe(true);
  });
});
