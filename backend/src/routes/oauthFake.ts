/**
 * The page that stands in for a provider's sign in screen.
 *
 * It exists only when `NUTREVO_OAUTH_PROVIDER=fake`, it is registered by `buildApp`
 * and nowhere else, and **it is not part of the contract**: it has no `operationId`,
 * so `contracts/openapi.json` does not describe it and `routes/contract.test.ts`
 * does not count it. It is scaffolding, and it is marked as such.
 *
 * What it does is the one thing a provider's page does: it sends the browser back to
 * the `redirect_uri` with a `code` and the `state` it was given. The code is
 * fabricated by `services/oauth/fakeOAuthProvider.ts`, which is the only thing that
 * can read it back — it is worth nothing to a real provider and nothing to anyone.
 *
 * `email` chooses who is coming back, so the whole round can be walked twice as the
 * same person (one account, linked) or twice as two people, without keys and without
 * spending anything.
 */
import { z } from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import {
  FAKE_AUTHORIZE_PATH,
  FAKE_DEFAULT_EMAIL,
  fakeAuthorizationCode,
} from "../services/oauth/index.js";

/** What the stand-in page accepts. */
const FakeAuthorizeQuerySchema = z.object({
  provider: z.enum(["google", "apple"]),
  state: z.string().min(1),
  redirect_uri: z.url(),
  email: z.email().optional(),
});

/** The stand-in authorization page, registered only in `fake` mode. */
export const fakeOAuthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    FAKE_AUTHORIZE_PATH,
    {
      schema: {
        // No `operationId`, and hidden from the document on purpose: this is not an
        // operation of the API, it is a provider that does not exist.
        hide: true,
        querystring: FakeAuthorizeQuerySchema,
      },
    },
    async (request, reply) => {
      const { provider, state, email } = request.query;
      const redirectUri = request.query.redirect_uri;

      const destination = new URL(redirectUri);
      destination.searchParams.set(
        "code",
        fakeAuthorizationCode({
          provider,
          email: email ?? FAKE_DEFAULT_EMAIL,
        }),
      );
      destination.searchParams.set("state", state);

      return reply.redirect(destination.toString(), 302);
    },
  );
};
