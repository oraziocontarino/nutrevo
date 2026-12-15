/**
 * The real provider, driven by a `fetch` of our own: it never reaches the network.
 *
 * What is worth proving here is not that it can parse a happy answer, but the four
 * promises it makes: the key goes in one header and nowhere else, a transient
 * failure is retried exactly once, a refusal is not retried at all, and an answer
 * that does not pass its schema is thrown away.
 */
import { describe, expect, it } from "vitest";
import { isAppError } from "../../plugins/errorHandler.js";
import { createHttpAiProvider } from "./httpAiProvider.js";

/** The key this test watches for. It must appear in exactly one place. */
const API_KEY = "sk-test-not-a-real-key";

/** One recorded call. */
interface Recorded {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

/** A `fetch` that answers the given bodies in order and records what it was sent. */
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

/** A chat completion carrying `content` as its one message. */
function completion(content: unknown) {
  return {
    choices: [{ message: { content: JSON.stringify(content) } }],
    usage: { total_cost: 0.0012 },
  };
}

/** The provider under test. */
function provider(
  answers: readonly { status: number; body?: unknown }[],
  onCost?: (cost: number) => void,
) {
  const { call, calls } = stubFetch(answers);

  return {
    calls,
    ai: createHttpAiProvider({
      baseUrl: "https://ai.example.com/v1",
      model: "a-model",
      apiKey: API_KEY,
      fetchImpl: call,
      retryDelayMs: 0,
      ...(onCost === undefined ? {} : { onCost }),
    }),
  };
}

/** A search answer the schema accepts. */
const ONE_CANDIDATE = {
  candidates: [
    {
      brand: "Buona Crocchetta",
      name: "Adult Chicken & Rice",
      sourceUrl: "https://example.com/p",
      confidence: 0.91,
      matchReason: "Brand and name match",
    },
  ],
};

describe("the key", () => {
  it("travels in the Authorization header and nowhere else", async () => {
    const { ai, calls } = provider([
      { status: 200, body: completion(ONE_CANDIDATE) },
    ]);

    await ai.searchProduct({ query: "Buona Crocchetta" });

    const sent = calls[0];
    expect(sent?.url).toBe("https://ai.example.com/v1/chat/completions");

    const headers = sent?.init?.headers;
    expect(headers).toBeDefined();
    expect(JSON.stringify(headers)).toContain(API_KEY);

    // Not in the URL, not in the body.
    expect(sent?.url).not.toContain(API_KEY);
    expect(String(sent?.init?.body)).not.toContain(API_KEY);
  });

  it("never reaches the error a failure raises", async () => {
    const { ai } = provider([{ status: 400 }]);

    try {
      await ai.searchProduct({ query: "Buona Crocchetta" });
      expect.unreachable("the refusal was accepted");
    } catch (error) {
      expect(isAppError(error)).toBe(true);
      if (isAppError(error)) {
        expect(error.detail ?? "").not.toContain(API_KEY);
        expect(error.message).not.toContain(API_KEY);
      }
    }
  });

  it("is not in the name the ledger records", () => {
    const { ai } = provider([{ status: 200 }]);

    expect(ai.name).toBe("http");
    expect(ai.model).toBe("a-model");
    expect(JSON.stringify({ name: ai.name, model: ai.model })).not.toContain(
      API_KEY,
    );
  });
});

describe("the single retry", () => {
  it("tries once more after a transient failure, and succeeds", async () => {
    const { ai, calls } = provider([
      { status: 503 },
      { status: 200, body: completion(ONE_CANDIDATE) },
    ]);

    const found = await ai.searchProduct({ query: "Buona Crocchetta" });

    expect(calls).toHaveLength(2);
    expect(found).toHaveLength(1);
  });

  it("gives up as ai_unavailable after the second failure, and tries no third time", async () => {
    const { ai, calls } = provider([{ status: 500 }, { status: 500 }]);

    await expect(
      ai.searchProduct({ query: "Buona Crocchetta" }),
    ).rejects.toSatisfy(
      (error: unknown) => isAppError(error) && error.code === "ai_unavailable",
    );

    expect(calls).toHaveLength(2);
  });

  it("does not retry a refusal, because a 400 is our bug and will not pass", async () => {
    const { ai, calls } = provider([{ status: 400 }]);

    await expect(
      ai.searchProduct({ query: "Buona Crocchetta" }),
    ).rejects.toSatisfy(
      (error: unknown) => isAppError(error) && error.code === "ai_unavailable",
    );

    expect(calls).toHaveLength(1);
  });
});

describe("an answer that does not pass", () => {
  it("is ai_invalid_response when the body is not a chat completion", async () => {
    const { ai } = provider([{ status: 200, body: { nothing: true } }]);

    await expect(
      ai.searchProduct({ query: "Buona Crocchetta" }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.code === "ai_invalid_response",
    );
  });

  it("is ai_invalid_response when the message is not json", async () => {
    const { ai } = provider([
      {
        status: 200,
        body: { choices: [{ message: { content: "not json at all" } }] },
      },
    ]);

    await expect(
      ai.searchProduct({ query: "Buona Crocchetta" }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.code === "ai_invalid_response",
    );
  });

  it("is ai_invalid_response when the json does not fit the schema", async () => {
    const { ai } = provider([
      {
        status: 200,
        body: completion({
          candidates: [{ brand: "Senza il resto", confidence: 2 }],
        }),
      },
    ]);

    await expect(
      ai.searchProduct({ query: "Buona Crocchetta" }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.code === "ai_invalid_response",
    );
  });
});

describe("the cost", () => {
  it("is reported only when the API declares one", async () => {
    const costs: number[] = [];
    const { ai } = provider(
      [{ status: 200, body: completion(ONE_CANDIDATE) }],
      (cost) => costs.push(cost),
    );

    await ai.searchProduct({ query: "Buona Crocchetta" });
    expect(costs).toStrictEqual([0.0012]);

    const silent = provider(
      [
        {
          status: 200,
          body: {
            choices: [{ message: { content: JSON.stringify(ONE_CANDIDATE) } }],
          },
        },
      ],
      (cost) => costs.push(cost),
    );

    await silent.ai.searchProduct({ query: "Buona Crocchetta" });
    // Still one: a cost nobody declared is never guessed at.
    expect(costs).toStrictEqual([0.0012]);
  });
});
