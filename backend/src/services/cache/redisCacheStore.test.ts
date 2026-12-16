/**
 * What the cache must keep doing, whoever is speaking the protocol underneath.
 *
 * Every test here goes through the `CacheStore` port and through a Redis that is a
 * plain TCP server in this process: no container, no network beyond the loopback, no
 * fixed port. That is deliberate — these are the guarantees of the *port*, and they
 * have to survive a change of client. They did survive one.
 *
 * The promise being proved is always the same: **nothing here may throw, and nothing
 * here may refuse a request.** A container that is off, a socket that dies halfway
 * through a reply, a URL that is nonsense — each one is a miss.
 */
import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { testConfig } from "../../test/app.js";
import { protectCache } from "./cacheStore.js";
import { createCacheStore } from "./index.js";
import { createRedisCacheStore } from "./redisCacheStore.js";

/** One command, as the fake server received it. */
type Command = readonly string[];

/** What a test does with each command that arrives. */
type Handler = (command: Command, socket: net.Socket) => void;

/** A Redis that only exists for the length of one test. */
interface FakeRedis {
  readonly url: string;
  /** Every command received, in order, the handshake included. */
  readonly received: Command[];
  stop(): Promise<void>;
}

/** A bulk string reply, or the nil one. */
function bulk(value: string | null): string {
  return value === null
    ? "$-1\r\n"
    : `$${String(Buffer.byteLength(value))}\r\n${value}\r\n`;
}

/**
 * One complete command off the front of the buffer, if there is one yet.
 *
 * A request is always an array of bulk strings, which is the one shape of RESP a
 * server has to read. The tests only ever send ASCII, so counting characters and
 * counting bytes are the same thing here.
 */
function takeCommand(
  buffer: string,
): { command: string[]; rest: string } | null {
  if (!buffer.startsWith("*")) {
    return null;
  }

  let cursor = buffer.indexOf("\r\n");
  if (cursor === -1) {
    return null;
  }

  const count = Number(buffer.slice(1, cursor));
  cursor += 2;

  const command: string[] = [];
  for (let index = 0; index < count; index += 1) {
    if (buffer[cursor] !== "$") {
      return null;
    }

    const head = buffer.indexOf("\r\n", cursor);
    if (head === -1) {
      return null;
    }

    const length = Number(buffer.slice(cursor + 1, head));
    const start = head + 2;
    if (buffer.length < start + length + 2) {
      return null;
    }

    command.push(buffer.slice(start, start + length));
    cursor = start + length + 2;
  }

  return { command, rest: buffer.slice(cursor) };
}

/** Everything a test started, taken down even when the test failed. */
const running: FakeRedis[] = [];

afterEach(async () => {
  while (running.length > 0) {
    await running.pop()?.stop();
  }
});

/** A Redis on a port the operating system picks, answering as the test says. */
async function startFakeRedis(handle: Handler): Promise<FakeRedis> {
  const received: Command[] = [];
  const open = new Set<net.Socket>();

  const server = net.createServer((socket) => {
    open.add(socket);
    socket.on("close", () => open.delete(socket));
    // A client destroyed mid-reply makes the server end throw otherwise.
    socket.on("error", () => undefined);

    let buffer = "";
    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        const parsed = takeCommand(buffer);
        if (parsed === null) {
          return;
        }
        buffer = parsed.rest;
        received.push(parsed.command);
        handle(parsed.command, socket);
      }
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const port =
    typeof address === "object" && address !== null ? address.port : 0;

  const fake: FakeRedis = {
    url: `redis://127.0.0.1:${String(port)}`,
    received,
    async stop() {
      for (const socket of open) {
        socket.destroy();
      }
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    },
  };

  running.push(fake);
  return fake;
}

/** A Redis that really remembers, in a `Map`, for as long as the test lasts. */
function memoryHandler(): Handler {
  const entries = new Map<string, string>();

  return (command, socket) => {
    switch (command[0]?.toUpperCase()) {
      case "GET":
        socket.write(bulk(entries.get(command[1] ?? "") ?? null));
        return;
      case "SET":
        entries.set(command[1] ?? "", command[2] ?? "");
        socket.write("+OK\r\n");
        return;
      case "DEL": {
        let dropped = 0;
        for (const key of command.slice(1)) {
          if (entries.delete(key)) {
            dropped += 1;
          }
        }
        socket.write(`:${String(dropped)}\r\n`);
        return;
      }
      default:
        // The handshake, whatever it turns out to be.
        socket.write("+OK\r\n");
    }
  };
}

/** The commands the cache itself sent, with the client's handshake dropped. */
const HANDSHAKE = new Set(["HELLO", "CLIENT", "AUTH", "SELECT"]);

function cacheCommands(fake: FakeRedis): Command[] {
  return fake.received.filter(
    (command) => !HANDSHAKE.has(command[0]?.toUpperCase() ?? ""),
  );
}

describe("the redis cache, when redis answers", () => {
  it("serves back what it stored", async () => {
    const fake = await startFakeRedis(memoryHandler());
    const cache = createRedisCacheStore({ url: fake.url });

    await cache.set("lookup:barcode:8012345678903", "product-1", 604_800);
    expect(await cache.get("lookup:barcode:8012345678903")).toBe("product-1");

    await cache.delete(["lookup:barcode:8012345678903"]);
    expect(await cache.get("lookup:barcode:8012345678903")).toBeNull();

    await cache.close();
  });

  it("asks for a lifetime in whole seconds, the way the chain chose them", async () => {
    const fake = await startFakeRedis(memoryHandler());
    const cache = createRedisCacheStore({ url: fake.url });

    await cache.set("opff:8012345678903", "{}", 604_800);
    await cache.close();

    expect(cacheCommands(fake)[0]).toEqual([
      "SET",
      "opff:8012345678903",
      "{}",
      "EX",
      "604800",
    ]);
  });

  it("answers null for a key nobody wrote", async () => {
    const fake = await startFakeRedis(memoryHandler());
    const cache = createRedisCacheStore({ url: fake.url });

    expect(await cache.get("directory:0000000000000")).toBeNull();
    await cache.close();
  });

  it("writes the key once with the prefix of this project", async () => {
    // The whole chain as the service builds it: `createCacheStore` from the
    // configuration, wrapped by the port's guard exactly like `plugins/services.ts`
    // does. Two prefixes would mean one of the two wraps is one too many.
    const fake = await startFakeRedis(memoryHandler());
    const cache = protectCache(
      createCacheStore(testConfig({ NUTREVO_REDIS_URL: fake.url })),
    );

    await cache.set("opff:8012345678903", "{}", 604_800);
    await cache.close();

    expect(cacheCommands(fake)[0]?.[1]).toBe("nv:opff:8012345678903");
  });
});

describe("the redis cache, when redis does not", () => {
  it("is a miss when the connection dies halfway through a request", async () => {
    // The container restarted at lunchtime, or the socket was reset by something in
    // the middle: the command is already on the wire and the reply never comes. The
    // person waiting must see a miss, not an exception.
    const fake = await startFakeRedis((command, socket) => {
      if (command[0]?.toUpperCase() === "GET") {
        socket.destroy();
        return;
      }
      socket.write("+OK\r\n");
    });

    const cache = createRedisCacheStore({ url: fake.url });

    await expect(cache.get("lookup:barcode:8012345678903")).resolves.toBeNull();
    // And the one after it, which meets a store that already knows it is down.
    await expect(cache.get("opff:8012345678903")).resolves.toBeNull();

    await cache.close();
  });

  it("is a miss when a write loses the connection", async () => {
    const fake = await startFakeRedis((command, socket) => {
      if (command[0]?.toUpperCase() === "SET") {
        socket.destroy();
        return;
      }
      socket.write("+OK\r\n");
    });

    const cache = createRedisCacheStore({ url: fake.url });

    await expect(
      cache.set("opff:8012345678903", "{}", 604_800),
    ).resolves.toBeUndefined();

    await cache.close();
  });

  it("is a miss when nothing is listening at all", async () => {
    // A port that was open for just long enough to be free: the container is off.
    const fake = await startFakeRedis(memoryHandler());
    const { url } = fake;
    await fake.stop();
    running.length = 0;

    const cache = createRedisCacheStore({ url, connectTimeoutMs: 200 });

    expect(await cache.get("opff:8012345678903")).toBeNull();
    await expect(
      cache.set("opff:8012345678903", "{}", 60),
    ).resolves.toBeUndefined();
    await expect(cache.delete(["opff:8012345678903"])).resolves.toBeUndefined();

    await cache.close();
  });

  it("is a miss, and not a failed boot, when the url is nonsense", async () => {
    const cache = createRedisCacheStore({ url: "this is not a url" });

    expect(await cache.get("opff:8012345678903")).toBeNull();
    await cache.close();
  });

  it("says it is down, says it is back, and never says the url", async () => {
    // The container blinks: the first read loses its socket, the next one finds it
    // up again. A cache that stayed down for ever after one blink would need the
    // service restarted to be useful, which is not a cache either.
    const answers = memoryHandler();
    let blinked = false;
    const fake = await startFakeRedis((command, socket) => {
      if (!blinked && command[0]?.toUpperCase() === "GET") {
        blinked = true;
        socket.destroy();
        return;
      }
      answers(command, socket);
    });

    const said: string[] = [];
    const cache = createRedisCacheStore({
      url: fake.url,
      reconnectCooldownMs: 0,
      onStateChange: (message) => said.push(message),
    });

    expect(await cache.get("opff:8012345678903")).toBeNull();
    await cache.set("opff:8012345678903", "{}", 60);
    expect(await cache.get("opff:8012345678903")).toBe("{}");

    expect(said).toHaveLength(2);
    expect(said[0]).toContain("miss");
    expect(said[1]).toContain("answering again");
    for (const message of said) {
      expect(message).not.toContain("127.0.0.1");
    }

    await cache.close();
  });

  it("closes twice without complaining", async () => {
    const fake = await startFakeRedis(memoryHandler());
    const cache = createRedisCacheStore({ url: fake.url });

    await cache.get("opff:8012345678903");
    await cache.close();
    await expect(cache.close()).resolves.toBeUndefined();
  });
});
