/**
 * Redis, through the official client.
 *
 * **Why a library, after a version without one.** This file used to speak RESP2 over
 * a bare socket, on the argument that five commands are five lines each and that any
 * failure here is only a miss. The argument was true and the choice was still wrong: a
 * protocol client is code we own for ever and that nobody reviews again — reconnection,
 * timeouts, a reply that arrives in two chunks, a socket that dies between the header
 * and the body of a bulk string. A real client has met all of those on thousands of
 * installations; we would have met them one at a time, in production, each one a
 * surprise. «Fixed versions» is the rule of this project, not «no dependencies».
 *
 * **What this file is still responsible for**, because no client gives it to you:
 *
 *  - **nothing throws, ever.** No URL, container off, connection dropped halfway
 *    through the afternoon — all of it is a miss and the chain goes to the next step.
 *    `reconnectStrategy: false` and `disableOfflineQueue` are what make that true
 *    rather than hopeful: the client never queues a command behind a socket that is
 *    not there, and never reconnects on its own behind our back;
 *  - **a cooldown.** Without it a dead container turns every request into a fresh
 *    connection attempt plus its timeout, and the thing that was meant to make the
 *    chain faster becomes a second of latency on every scan;
 *  - **a deadline on every command.** A slow cache is worse than no cache, and a
 *    client happily waits as long as the server takes;
 *  - **the URL is never said out loud.** It may carry a password, so it goes to the
 *    client and nowhere else — not to a log, not to a state message, not to an error.
 */
import { createClient } from "redis";
import type { CacheStore } from "./cacheStore.js";

/** How long the socket has to open before the cache gives up on it. */
export const REDIS_CONNECT_TIMEOUT_MS = 1_000;

/** How long one command has to answer. Short: a slow cache is worse than none. */
export const REDIS_COMMAND_TIMEOUT_MS = 500;

/**
 * How long the store waits before trying to connect again after a failure.
 *
 * Without it a dead container turns every single request into a fresh connection
 * attempt plus its timeout, and the cache that was supposed to make things faster
 * becomes a second of latency on every scan.
 */
export const REDIS_RECONNECT_COOLDOWN_MS = 10_000;

/** What the store needs. The URL may hold a password: it is never logged as it is. */
export interface RedisCacheStoreOptions {
  readonly url: string;
  /** Told once when the cache goes down and once when it comes back. Never the URL. */
  readonly onStateChange?: (message: string) => void;
  readonly connectTimeoutMs?: number;
  readonly commandTimeoutMs?: number;
  readonly reconnectCooldownMs?: number;
  /** The clock, so a test can hold the cooldown still. */
  readonly now?: () => number;
}

/** The client, named once so the rest of the file reads. */
type RedisClient = ReturnType<typeof createClient>;

/** What a command that ran out of time answers with. Never a value of the cache. */
const TIMED_OUT = Symbol("the cache did not answer in time");

/** Builds the store. Nothing above it ever sees the URL. */
export function createRedisCacheStore(
  options: RedisCacheStoreOptions,
): CacheStore {
  const connectTimeoutMs = options.connectTimeoutMs ?? REDIS_CONNECT_TIMEOUT_MS;
  const commandTimeoutMs = options.commandTimeoutMs ?? REDIS_COMMAND_TIMEOUT_MS;
  const cooldownMs = options.reconnectCooldownMs ?? REDIS_RECONNECT_COOLDOWN_MS;
  const clock = options.now ?? (() => Date.now());

  let client: RedisClient | null = null;
  let connecting: Promise<RedisClient | null> | null = null;
  let downUntilMs = 0;
  let closed = false;
  let announcedDown = false;

  /** Lets go of whatever is open and starts the cooldown. Said once, not per call. */
  function drop(reason: string): void {
    const open = client;
    client = null;
    downUntilMs = clock() + cooldownMs;
    discard(open);

    if (!announcedDown) {
      announcedDown = true;
      options.onStateChange?.(
        `the cache is unavailable (${reason}); every read is a miss`,
      );
    }
  }

  /** Throws away a client, whatever state it is in. */
  function discard(open: RedisClient | null): void {
    try {
      open?.destroy();
    } catch {
      // Already gone. There is nothing to close and nobody to tell.
    }
  }

  /**
   * An open client, or `null`.
   *
   * One attempt at a time: a burst of scans on a cold cache must not open a socket
   * each, and must not each wait out their own connection timeout.
   */
  async function connect(): Promise<RedisClient | null> {
    if (closed || clock() < downUntilMs) {
      return null;
    }
    if (client !== null) {
      return client;
    }
    if (connecting !== null) {
      return connecting;
    }

    connecting = openClient().finally(() => {
      connecting = null;
    });

    const open = await connecting;
    if (open === null) {
      // Not through `drop`: there was nothing open, and the reason is always the
      // same one — the container is not answering.
      downUntilMs = clock() + cooldownMs;
      if (!announcedDown) {
        announcedDown = true;
        options.onStateChange?.(
          "the cache is unavailable (it did not connect); every read is a miss",
        );
      }
      return null;
    }

    client = open;
    if (announcedDown) {
      announcedDown = false;
      options.onStateChange?.("the cache is answering again");
    }

    return open;
  }

  /** One connection, from a URL that may well be unusable. */
  async function openClient(): Promise<RedisClient | null> {
    let created: RedisClient;
    try {
      // The URL carries the host, the port, the credentials and the database: the
      // client parses all four, which is four fewer things for this file to get
      // wrong. A URL it cannot parse throws here and means «no cache».
      created = createClient({
        url: options.url,
        socket: {
          connectTimeout: connectTimeoutMs,
          // We own the reconnection, because we own the cooldown. Left to itself the
          // client would retry behind our back for ever.
          reconnectStrategy: false,
        },
        // A command written while the socket is down must fail now, not wait in a
        // queue for a connection that is not coming.
        disableOfflineQueue: true,
      });
    } catch {
      return null;
    }

    // Without a listener an `error` event is thrown at the process, and a cache would
    // take the service down — the one thing this file exists to prevent.
    created.on("error", () => {
      if (client === created) {
        drop("the connection was lost");
      }
    });

    try {
      await created.connect();
      return created;
    } catch {
      discard(created);
      return null;
    }
  }

  /** One command, with its deadline. Answers the fallback for every failure alike. */
  async function command<Value>(
    run: (open: RedisClient) => Promise<Value>,
    fallback: Value,
  ): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const open = await connect();
      if (open === null) {
        return fallback;
      }

      const deadline = new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(TIMED_OUT), commandTimeoutMs);
      });

      const answer = await Promise.race([run(open), deadline]);
      if (answer === TIMED_OUT) {
        // A command that did not answer in time leaves a connection we can no longer
        // reason about, and a cache nobody can wait for. It goes.
        drop("a command timed out");
        return fallback;
      }

      return answer;
    } catch {
      // A refused command is not a reason to throw the connection away — but a
      // connection that is no longer open is, and the `error` event may have fired
      // while this command was still in flight.
      if (client !== null && !client.isOpen) {
        drop("the connection was lost");
      }
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    name: "redis",

    async get(key) {
      return command<string | null>(async (open) => open.get(key), null);
    },

    async set(key, value, ttlSeconds) {
      await command<string | null>(
        async (open) =>
          open.set(key, value, {
            // Whole seconds, at least one: the lifetimes the chain chose live in
            // `index.ts`, and this is only how they are spelled on the wire.
            expiration: {
              type: "EX",
              value: Math.max(1, Math.trunc(ttlSeconds)),
            },
          }),
        null,
      );
    },

    async delete(keys) {
      if (keys.length === 0) {
        return;
      }
      await command<number>(async (open) => open.del([...keys]), 0);
    },

    async close() {
      closed = true;
      const open = client;
      client = null;
      discard(open);
    },
  };
}
