/**
 * The one paid call of the scanning screen, driven by a `fetch` of our own.
 *
 * What matters here is not that a happy answer parses. It is the two guards that
 * stand between a model and a reader who is being shown «what the camera saw»: the
 * confidence it declares, and whether what it proposes was really on the box. Both
 * are enforced here, on the server, so that no client can be the one that forgets.
 */
import { describe, expect, it } from "vitest";
import type { CallOutcome } from "../../repositories/index.js";
import { createScanRefiner } from "./refineScanText.js";

const API_KEY = "sk-test-not-a-real-key";

/** What the camera read off a pack of Purina One, mistakes included. */
const READING = "PURlNA 0NE\nADUIT CHICKEN\ncrocchette per gatto 1,5 kg";

interface Recorded {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

function stubFetch(answers: readonly { status: number; body?: unknown }[]): {
  call: typeof fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  let index = 0;

  const call: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    const answer = answers[Math.min(index, answers.length - 1)];
    index += 1;

    return new Response(JSON.stringify(answer?.body ?? {}), {
      status: answer?.status ?? 500,
      headers: { "content-type": "application/json" },
    });
  };

  return { call, calls };
}

function completion(content: unknown) {
  return {
    choices: [{ message: { content: JSON.stringify(content) } }],
    usage: { total_cost: 0.00002 },
  };
}

/** The refiner under test, with the ledger it wrote to. */
function refiner(answers: readonly { status: number; body?: unknown }[]) {
  const { call, calls } = stubFetch(answers);
  const ledger: { outcome: CallOutcome; durationMs: number }[] = [];

  return {
    calls,
    ledger,
    scan: createScanRefiner({
      baseUrl: "https://ai.example.com/v1",
      model: "a-model",
      apiKey: API_KEY,
      fetchImpl: call,
      onCall: (report) => {
        ledger.push({
          outcome: report.outcome,
          durationMs: report.durationMs,
        });
      },
    }),
  };
}

describe("createScanRefiner", () => {
  it("corrects the letters the camera got wrong and proposes the product", async () => {
    const { scan } = refiner([
      {
        status: 200,
        body: completion({
          text: "Purina One Adult Chicken crocchette per gatto 1,5 kg",
          brand: "Purina One",
          name: "Adult Chicken",
          confidence: 0.92,
        }),
      },
    ]);

    const refinement = await scan.refine({ text: READING });

    expect(refinement).not.toBeNull();
    expect(refinement?.brand).toBe("Purina One");
    expect(refinement?.name).toBe("Adult Chicken");
    expect(refinement?.text).toContain("Purina One");
  });

  it("proposes nothing when the model is not sure enough", async () => {
    const { scan } = refiner([
      {
        status: 200,
        body: completion({
          text: "Purina One Adult Chicken",
          brand: "Purina One",
          name: "Adult Chicken",
          // Under the threshold the contract publishes. Everything else about
          // this answer is perfectly good, and it still proposes nothing.
          confidence: 0.55,
        }),
      },
    ]);

    const refinement = await scan.refine({ text: READING });

    expect(refinement?.brand).toBeNull();
    expect(refinement?.name).toBeNull();
    // The confidence is still reported as the model gave it: the preview text is
    // honest about having been tidied, and nothing claims a brand.
    expect(refinement?.confidence).toBeCloseTo(0.55);
    expect(refinement?.text).toBe("Purina One Adult Chicken");
  });

  it("refuses a brand that was never on the box, however sure the model is", async () => {
    const { scan } = refiner([
      {
        status: 200,
        body: completion({
          text: "Royal Canin Sterilised 37",
          // Nothing resembling «Royal Canin» was read. This is the model
          // recognising a pack it has seen elsewhere, and it is the exact failure
          // the reader could never catch on their own.
          brand: "Royal Canin",
          name: "Sterilised 37",
          confidence: 0.98,
        }),
      },
    ]);

    const refinement = await scan.refine({ text: READING });

    expect(refinement?.brand).toBeNull();
    expect(refinement?.name).toBeNull();
  });

  it("keeps a grounded brand when the name alone is an invention", async () => {
    const { scan } = refiner([
      {
        status: 200,
        body: completion({
          text: "Purina One Sterilised Salmon",
          brand: "Purina One",
          name: "Sterilised Salmon",
          confidence: 0.9,
        }),
      },
    ]);

    const refinement = await scan.refine({ text: READING });

    // The two fields are judged one by one: half an answer that is true beats
    // throwing away the half that was right.
    expect(refinement?.brand).toBe("Purina One");
    expect(refinement?.name).toBeNull();
  });

  it("throws away an answer that does not pass its schema", async () => {
    const { scan, ledger } = refiner([
      { status: 200, body: completion({ brand: 42, confidence: "very" }) },
    ]);

    expect(await scan.refine({ text: READING })).toBeNull();
    expect(ledger.at(0)?.outcome).toBe("invalid_response");
  });

  it("gives up on a refusal and records it", async () => {
    const { scan, ledger } = refiner([{ status: 503 }]);

    expect(await scan.refine({ text: READING })).toBeNull();
    expect(ledger.at(0)?.outcome).toBe("unavailable");
  });

  it("writes the key in one place and the text in none of the headers", async () => {
    const { scan, calls } = refiner([
      {
        status: 200,
        body: completion({
          text: "Purina One",
          brand: "Purina One",
          name: null,
          confidence: 0.9,
        }),
      },
    ]);

    await scan.refine({ text: READING });

    const headers = JSON.stringify(calls.at(0)?.init?.headers ?? {});
    expect(headers).toContain(API_KEY);
    expect(headers.match(new RegExp(API_KEY, "g"))?.length).toBe(1);
    expect(String(calls.at(0)?.init?.body ?? "")).not.toContain(API_KEY);
  });

  it("records every call, successful ones included", async () => {
    const { scan, ledger } = refiner([
      {
        status: 200,
        body: completion({
          text: "Purina One",
          brand: "Purina One",
          name: null,
          confidence: 0.9,
        }),
      },
    ]);

    await scan.refine({ text: READING });

    expect(ledger).toHaveLength(1);
    expect(ledger.at(0)?.outcome).toBe("ok");
  });
});
