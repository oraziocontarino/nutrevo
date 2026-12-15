/**
 * The entry point, for now a placeholder: a Fastify server with the health route and
 * nothing else. The backend wave replaces it with the real service — configuration,
 * Mongo, routes validated with the schemas of `@nutrevo/contracts`, scoring engine.
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import Fastify from "fastify";

/** The port the service listens on, unless the environment says otherwise. */
export const DEFAULT_PORT = 3002;

/** The port asked for by the environment, or the default one. */
export function readPort(): number {
  const raw = process.env["NUTREVO_BACKEND_PORT"];
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_PORT;
  }

  const port = Number.parseInt(raw, 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(
      "NUTREVO_BACKEND_PORT must be a port number between 1 and 65535",
    );
  }

  return port;
}

/** The server, built but not listening: the tests take it from here. */
export function buildServer() {
  const app = Fastify({ logger: true });

  app.get("/api/health", () => ({ status: "ok" }));

  return app;
}

/** Listening belongs to the process, so it only happens when this file is run. */
const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  pathToFileURL(resolve(entryPoint)).href === import.meta.url
) {
  const app = buildServer();
  await app.listen({ host: "127.0.0.1", port: readPort() });
}
