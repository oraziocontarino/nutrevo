/**
 * Where the browser believes this service lives.
 *
 * **It is not where the process listens, and confusing the two broke «sign in with
 * Google» on every device but the Mac.** The backend listens on `0.0.0.0:3002`
 * inside a container; the browser arrives through nginx on `https://…:8445`. An
 * address built from the listening interface is wrong three times over: `0.0.0.0` is
 * «every interface», not somewhere to connect to; the port is published on the
 * loopback of the Mac alone; and the scheme is `http`, which a page served over
 * `https` refuses to follow as mixed content — silently, without an error a user
 * could report.
 *
 * So any absolute URL this service hands to a browser — the page of an identity
 * provider, the `redirect_uri` it declares to one — is built on the origin **the
 * request came in on**, never on the socket it was accepted on.
 *
 * ## What is trusted
 *
 * In order:
 *
 *  1. `NUTREVO_PUBLIC_URL`, when the deployment sets it. A configured value depends
 *     on no header at all, and it is the right answer wherever the address is known
 *     in advance. The caller applies this one; this module never sees it.
 *  2. `X-Forwarded-Proto` and `X-Forwarded-Host`, which **nginx overwrites on every
 *     proxied request** (`proxy_set_header`, see
 *     `infra/nginx/templates/nutrevo.conf.template`), so a client cannot smuggle its
 *     own through the gateway. The values are still validated here rather than
 *     trusted on sight, because the backend port is reachable directly from the Mac.
 *  3. The `Host` of the request with the scheme it arrived on, which is what a
 *     backend running without a gateway sees.
 *
 * The one thing never used is the address the socket is bound to.
 */

/** The headers an origin can be read from, as a request carries them. */
export interface ForwardedHeaders {
  /** `X-Forwarded-Proto`, when there is a proxy in front. */
  readonly forwardedProto: string | undefined;
  /** `X-Forwarded-Host`, with its port when the proxy includes one. */
  readonly forwardedHost: string | undefined;
  /** The `Host` of the request itself. */
  readonly host: string | undefined;
  /** The scheme the request arrived on, as the server saw it. */
  readonly protocol: string;
}

/** The two schemes a browser can follow back here. */
const SCHEMES = new Set(["http", "https"]);

/**
 * A host a browser could connect to: a name or an address, with an optional port.
 *
 * `0.0.0.0` is refused on purpose even though it parses: it is the wildcard of a
 * listening socket and the very mistake this module exists to prevent.
 */
const HOST_PATTERN = /^(?:\[[0-9a-fA-F:]+\]|[a-zA-Z0-9.-]+)(?::\d{1,5})?$/u;

/** Whether a host is one a client could actually reach. */
function isUsableHost(host: string): boolean {
  if (!HOST_PATTERN.test(host)) {
    return false;
  }

  const withoutPort = host.replace(/:\d{1,5}$/u, "");
  return withoutPort !== "0.0.0.0" && withoutPort !== "[::]";
}

/**
 * The first value of a header that a chain of proxies may have made a list.
 *
 * Only the first is read: it is the one the proxy closest to the client wrote, and
 * taking the last would let a client append its own.
 */
function firstValue(header: string | undefined): string | undefined {
  if (header === undefined) {
    return undefined;
  }

  const first = header.split(",")[0]?.trim();
  return first === undefined || first === "" ? undefined : first;
}

/** An origin without its trailing slash, or `null` when the URL is not one. */
export function originOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return SCHEMES.has(parsed.protocol.replace(":", "")) ? parsed.origin : null;
  } catch {
    return null;
  }
}

/**
 * The origin a request came in on: `https://127.0.0.1:8445`, never
 * `http://0.0.0.0:3002`.
 *
 * `null` when nothing usable was sent, which in practice means a request without a
 * `Host` — the caller decides what that is worth.
 */
export function requestOriginOf(headers: ForwardedHeaders): string | null {
  const proto = firstValue(headers.forwardedProto)?.toLowerCase();
  const forwardedHost = firstValue(headers.forwardedHost);

  if (
    proto !== undefined &&
    SCHEMES.has(proto) &&
    forwardedHost !== undefined &&
    isUsableHost(forwardedHost)
  ) {
    return `${proto}://${forwardedHost}`;
  }

  const host = firstValue(headers.host);
  const scheme = headers.protocol.toLowerCase();
  if (host !== undefined && isUsableHost(host) && SCHEMES.has(scheme)) {
    return `${scheme}://${host}`;
  }

  return null;
}

/** Whether a URL sits on an origin, used to keep a redirect at home. */
export function isOnOrigin(url: string, origin: string): boolean {
  const candidate = originOf(url);
  return candidate !== null && candidate === originOf(origin);
}
