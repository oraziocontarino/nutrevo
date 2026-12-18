/**
 * The optical reader's engine is **ours**, and is actually there.
 *
 * ## Why this test exists at all
 *
 * By default `tesseract.js` downloads its worker, its WebAssembly core and the
 * Italian model from `cdn.jsdelivr.net` the first time somebody points the
 * camera at a pack. Those three requests are now served by us, from our own
 * origin, out of `node_modules` at build time. The arrangement has a seam: the
 * served prefix is written in `apps/web/vite.config.ts`, where the files are
 * emitted, and in `business-logic/src/scan/ocr.ts`, where they are asked for.
 * Two places, and nothing a compiler can hold together across two packages.
 *
 * A mismatch between them does not look like a broken build. It looks like «the
 * reader did not load» — on somebody's phone, in a shop, weeks later. So the
 * seam is checked here, from the outside, by asking the server for every path
 * the library will ask for, spelled exactly as it will spell it.
 *
 * ## What it proves, and what it does not
 *
 * It proves the files are served, are the right size, and begin with the right
 * bytes. It does **not** prove the engine runs: that needs several seconds of
 * WebAssembly per frame, and this suite is not the place to pay for it. What
 * actually runs the engine is nothing in this repository yet, and that gap is
 * written down rather than papered over.
 *
 * It runs on **both** engines, which for the core files is the point: WebKit is
 * what the reader who reported this is using, and it is the one we were not
 * testing on.
 */
import { expect, test } from "@playwright/test";

/**
 * Every path the library asks for, spelled as the library spells it.
 *
 * `corePath` and `langPath` are directories that `tesseract.js` appends a
 * filename to, so these are not our URLs to choose: they are its, and writing
 * them out by hand here is the whole value of the test.
 */
const SERVED: readonly {
  readonly path: string;
  readonly leastBytes: number;
}[] = [
  { path: "/tesseract/worker.min.js", leastBytes: 50_000 },
  {
    path: "/tesseract/core/tesseract-core-lstm.wasm.js",
    leastBytes: 2_000_000,
  },
  {
    path: "/tesseract/core/tesseract-core-simd-lstm.wasm.js",
    leastBytes: 2_000_000,
  },
  {
    path: "/tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js",
    leastBytes: 2_000_000,
  },
  { path: "/tesseract/lang/ita.traineddata.gz", leastBytes: 1_000_000 },
];

test("the reader's engine is served by us, not by a CDN", async ({
  request,
}) => {
  for (const { path, leastBytes } of SERVED) {
    const response = await request.get(path);

    expect(response.status(), `${path} should be served`).toBe(200);
    // A 200 that is the index page would pass a status check and fail at run
    // time: a single-page app answers every unknown path with its own HTML.
    const body = await response.body();
    expect(
      body.byteLength,
      `${path} should not be the index page`,
    ).toBeGreaterThan(leastBytes);
  }
});

test("the Italian model arrives in one of the two shapes the worker reads", async ({
  request,
}) => {
  /*
   * Measured, because it differs by server and both ways work.
   *
   * `vite preview` sees the `.gz` extension and answers with
   * `Content-Encoding: gzip`, so the browser unpacks it before the worker's
   * `fetch` ever sees it and the worker gets the plain model. nginx, by
   * default, does not set that header, so the worker gets the gzip and unpacks
   * it itself — it checks the magic bytes for exactly this reason.
   *
   * What must never happen is the third shape: a 200 that is the index page,
   * which a single-page app answers every unknown path with and which would
   * fail far away from here, as «the reader did not load».
   */
  const response = await request.get("/tesseract/lang/ita.traineddata.gz");
  const body = await response.body();
  const encoded = response.headers()["content-encoding"] !== undefined;

  if (encoded) {
    // Already unpacked by the transport: the worker takes it as it is.
    expect(body.byteLength).toBeGreaterThan(1_000_000);
  } else {
    expect([body[0], body[1]]).toEqual([0x1f, 0x8b]);
  }
  // Neither shape begins with a tag.
  expect(body[0]).not.toBe("<".charCodeAt(0));
});
