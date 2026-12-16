/**
 * The search that is scraped, and the promise that goes with it.
 *
 * The markup below is a trimmed copy of what `html.duckduckgo.com/html/` really
 * answers, advertisements included. The point of every test here is the same one:
 * **this is not an official API**, so anything unexpected must read as «no results»
 * and never as a fault somebody has to see.
 */
import { describe, expect, it, vi } from "vitest";
import {
  DUCKDUCKGO_USER_AGENT,
  createDuckDuckGoSearchProvider,
  parseResults,
  resolveHref,
} from "./duckDuckGoSearchProvider.js";

/** A trimmed copy of a real result page: one advertisement, two real results. */
const RESULTS = `
<div class="result results_links_deep result--ad">
  <a rel="nofollow" class="result__a" href="https://duckduckgo.com/y.js?ad_domain=arcaplanet.it&amp;ad_provider=bingv7aa">Crocchette in offerta</a>
</div>
<div class="result results_links_deep">
  <a rel="nofollow" class="result__a" href="https://www.arcaplanet.it/orijen-kitten/p">Orijen Kitten &amp; Cat</a>
</div>
<div class="result results_links_deep">
  <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.orijen.ca%2Ffoods%2Fcat&amp;rut=abc">Orijen — composizione</a>
</div>
`;

describe("resolveHref", () => {
  it("follows their redirect to the page it really points at", () => {
    expect(
      resolveHref(
        "//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fa&amp;rut=x",
      ),
    ).toBe("https://example.com/a");
  });
});

describe("parseResults", () => {
  it("keeps the real results and drops the advertisement", () => {
    const hits = parseResults(RESULTS);

    expect(hits.map((hit) => hit.url)).toEqual([
      "https://www.arcaplanet.it/orijen-kitten/p",
      "https://www.orijen.ca/foods/cat",
    ]);
    expect(hits[0]?.title).toBe("Orijen Kitten & Cat");
  });

  it("answers nothing — not an error — when the markup is not what it was", () => {
    // The day they change the page, this is what must happen: no results, the chain
    // goes to step 6, and the application keeps working.
    expect(
      parseResults("<html><body>nothing we recognise</body></html>"),
    ).toEqual([]);
    expect(parseResults("")).toEqual([]);
  });
});

describe("createDuckDuckGoSearchProvider", () => {
  it("asks with a generic User-Agent and nothing about anybody", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response(RESULTS, { status: 200 }),
    );

    const provider = createDuckDuckGoSearchProvider({
      fetchImpl,
      minGapMs: 0,
      sleep: async () => undefined,
    });
    const hits = await provider.search("orijen kitten composizione", 5);

    expect(hits).toHaveLength(2);
    const headers = (fetchImpl.mock.calls[0]?.[1]?.headers ?? {}) as Record<
      string,
      string
    >;
    expect(headers["user-agent"]).toBe(DUCKDUCKGO_USER_AGENT);
  });

  it("reads being rate limited as nothing found", async () => {
    const provider = createDuckDuckGoSearchProvider({
      fetchImpl: async () => new Response("", { status: 429 }),
      minGapMs: 0,
      sleep: async () => undefined,
    });

    expect(await provider.search("qualunque cosa", 5)).toEqual([]);
  });

  it("reads a network that never answers as nothing found", async () => {
    const provider = createDuckDuckGoSearchProvider({
      fetchImpl: async () => {
        throw new Error("the socket went away");
      },
      minGapMs: 0,
      sleep: async () => undefined,
    });

    expect(await provider.search("qualunque cosa", 5)).toEqual([]);
  });

  it("leaves a gap between two searches rather than hammering", async () => {
    const waited: number[] = [];
    let clock = 0;

    const provider = createDuckDuckGoSearchProvider({
      fetchImpl: async () => new Response(RESULTS, { status: 200 }),
      now: () => clock,
      minGapMs: 2_000,
      sleep: async (ms) => {
        waited.push(ms);
        clock += ms;
      },
    });

    await provider.search("uno", 5);
    await provider.search("due", 5);

    expect(waited).toEqual([2_000]);
  });
});
