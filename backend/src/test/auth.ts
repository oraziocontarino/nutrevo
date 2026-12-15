/**
 * A signed in caller, for the tests of the routes behind a token.
 *
 * The session is opened the way a client opens one — a real user in `nv_users`, a
 * real `POST /api/auth/login` — rather than by forging a token: a test that mints its
 * own token stops proving that the guard works.
 */
import { LoginResponseSchema, type SessionUser } from "@nutrevo/contracts";
import type { FastifyInstance } from "fastify";
import { aUser, TEST_PASSWORD } from "./factories.js";

/** A caller with a token in hand. */
export interface SignedIn {
  readonly user: SessionUser;
  readonly accessToken: string;
  /** The header every call of this caller carries. */
  readonly headers: { readonly authorization: string };
}

/** Creates a user and signs them in. */
export async function signIn(
  app: FastifyInstance,
  overrides: { email?: string; role?: "user" | "admin" } = {},
): Promise<SignedIn> {
  const email = overrides.email ?? "sara@example.com";

  await app.repositories.users.ensureByEmail(
    await aUser({
      email,
      ...(overrides.role === undefined ? {} : { role: overrides.role }),
    }),
  );

  const response = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email, password: TEST_PASSWORD },
  });

  const login = LoginResponseSchema.parse(response.json());

  return {
    user: login.user,
    accessToken: login.accessToken,
    headers: { authorization: `Bearer ${login.accessToken}` },
  };
}
