/**
 * Where the browser thinks this service is, read from a request.
 *
 * The one thing these tests are really about: the listening socket is never the
 * answer. `0.0.0.0` is refused outright, because it is the exact value that made the
 * deployment hand out an authorization URL nobody could follow.
 */
import { describe, expect, it } from "vitest";
import { isOnOrigin, originOf, requestOriginOf } from "./publicOrigin.js";

/** A request as it arrives, with nothing set unless the test sets it. */
function headers(overrides: Partial<Parameters<typeof requestOriginOf>[0]>) {
  return {
    forwardedProto: undefined,
    forwardedHost: undefined,
    host: undefined,
    protocol: "http",
    ...overrides,
  };
}

describe("requestOriginOf", () => {
  it("reads the gateway's scheme and host, port included", () => {
    expect(
      requestOriginOf(
        headers({
          forwardedProto: "https",
          forwardedHost: "127.0.0.1:8445",
          host: "backend:3002",
        }),
      ),
    ).toBe("https://127.0.0.1:8445");
  });

  it("takes the first value of a header a chain of proxies made a list", () => {
    // The last one is whatever the client itself appended: reading it would hand the
    // choice of origin back to the caller.
    expect(
      requestOriginOf(
        headers({
          forwardedProto: "https, http",
          forwardedHost: "nutrevo.local, altrove.example.com",
        }),
      ),
    ).toBe("https://nutrevo.local");
  });

  it("falls back to the host of the request when there is no gateway", () => {
    expect(
      requestOriginOf(headers({ host: "127.0.0.1:3002", protocol: "http" })),
    ).toBe("http://127.0.0.1:3002");
  });

  it("refuses the wildcard the process listens on, however it arrives", () => {
    expect(
      requestOriginOf(
        headers({ forwardedProto: "http", forwardedHost: "0.0.0.0:3002" }),
      ),
    ).toBeNull();

    expect(requestOriginOf(headers({ host: "0.0.0.0:3002" }))).toBeNull();
  });

  it("refuses a scheme that is not one a browser comes back on", () => {
    expect(
      requestOriginOf(
        headers({
          forwardedProto: "javascript",
          forwardedHost: "nutrevo.local",
        }),
      ),
    ).toBeNull();
  });

  it("refuses a host that is not one, instead of pasting it into a URL", () => {
    expect(
      requestOriginOf(
        headers({
          forwardedProto: "https",
          forwardedHost: "nutrevo.local/evil?",
        }),
      ),
    ).toBeNull();
  });

  it("answers null when the request says nothing at all", () => {
    expect(requestOriginOf(headers({}))).toBeNull();
  });
});

describe("originOf and isOnOrigin", () => {
  it("keeps the port and drops the path", () => {
    expect(originOf("https://nutrevo.local:8445/accesso/oauth/google")).toBe(
      "https://nutrevo.local:8445",
    );
  });

  it("is not a prefix match: a longer host is another origin", () => {
    expect(
      isOnOrigin(
        "https://nutrevo.local.altrove.example.com/callback",
        "https://nutrevo.local",
      ),
    ).toBe(false);
  });

  it("tells http from https, and a port from another", () => {
    expect(isOnOrigin("http://nutrevo.local/x", "https://nutrevo.local")).toBe(
      false,
    );
    expect(
      isOnOrigin("https://nutrevo.local:8445/x", "https://nutrevo.local"),
    ).toBe(false);
  });

  it("accepts any path of the origin itself", () => {
    expect(
      isOnOrigin(
        "https://nutrevo.local/accesso/oauth/google",
        "https://nutrevo.local",
      ),
    ).toBe(true);
  });

  it("refuses what is not a URL at all", () => {
    expect(originOf("non-un-url")).toBeNull();
    expect(isOnOrigin("javascript:alert(1)", "https://nutrevo.local")).toBe(
      false,
    );
  });
});
