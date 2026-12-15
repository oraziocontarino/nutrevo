/**
 * Signing in and the current session.
 *
 * The password travels only in `LoginRequest`: it is never part of an answer, never
 * part of `SessionUser`, and never written to a log.
 */
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";

/** What a user is allowed to do. Only an `admin` reaches the admin panel. */
export const RoleSchema = z.enum(["user", "admin"]).openapi("Role", {
  description:
    "What the user is allowed to do. Review edits are decided by an `admin`.",
  example: "user",
});

export type Role = z.infer<typeof RoleSchema>;

/**
 * An identity provider the user can sign in with.
 *
 * Which of these a given deployment really offers is not decided here: it is what
 * `getAuthProviders` answers, because a server without the keys must not show a
 * button that cannot work.
 */
export const OAuthProviderSchema = z
  .enum(["google", "apple"])
  .openapi("OAuthProvider", {
    description: "An identity provider the user can sign in with",
    example: "google",
  });

export type OAuthProvider = z.infer<typeof OAuthProviderSchema>;

/** The user behind the current token. */
export const SessionUserSchema = z
  .object({
    id: IdSchema,
    email: z.email("The email is not a valid address").openapi({
      description: "Address the user signs in with",
      example: "sara@example.com",
    }),
    displayName: z.string().min(1).openapi({
      description: "Name to show in the interface",
      example: "Sara",
    }),
    role: RoleSchema,
    hasPassword: z.boolean().openapi({
      description:
        "Whether this account has a password at all. Whoever came in through a provider only has none, so the «change password» screen must not ask for a current one.",
      example: true,
    }),
    linkedProviders: z.array(OAuthProviderSchema).openapi({
      description:
        "The providers this account is linked to. Always present: an empty array means «email and password only».",
      example: ["google"],
    }),
  })
  .openapi("SessionUser");

export type SessionUser = z.infer<typeof SessionUserSchema>;

/** The least a password must be, checked the same way by the form and by the route. */
export const MIN_PASSWORD_LENGTH = 8;

/** A password field, written once: the same rule in every request that carries one. */
function password(description: string) {
  return z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `The password is at least ${String(MIN_PASSWORD_LENGTH)} characters`,
    )
    .openapi({ description, example: "una-password" });
}

/** The credentials of a user signing in. */
export const LoginRequestSchema = z
  .object({
    email: z
      .email("The email is not a valid address")
      .openapi({ example: "sara@example.com" }),
    password: password("Never echoed back, never logged"),
  })
  .openapi("LoginRequest");

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/** The tokens of a session and the user they belong to. */
export const LoginResponseSchema = z
  .object({
    accessToken: z.string().min(1).openapi({
      description:
        "Sent as `Authorization: Bearer <token>` on every other call",
    }),
    refreshToken: z.string().min(1).openapi({
      description: "Spent once by `refreshSession` to get a new access token",
    }),
    expiresAt: IsoDateTimeSchema.openapi({
      description: "When the access token stops being accepted",
    }),
    user: SessionUserSchema,
  })
  .openapi("LoginResponse");

export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/** Trading a refresh token for a new session. */
export const RefreshRequestSchema = z
  .object({
    refreshToken: z.string().min(1).openapi({
      description: "The refresh token of the session to renew",
    }),
  })
  .openapi("RefreshRequest");

export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;

/**
 * Opening an account. It answers a `LoginResponse`: whoever registers is already in,
 * so the interface never has to send them through the sign in form it just left.
 */
export const RegisterRequestSchema = z
  .object({
    email: z
      .email("The email is not a valid address")
      .openapi({ example: "sara@example.com" }),
    displayName: z.string().min(1, "The name is required").openapi({
      description: "Name to show in the interface",
      example: "Sara",
    }),
    password: password("Never echoed back, never logged"),
  })
  .openapi("RegisterRequest");

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

/** Asking for the email that carries a password reset link. */
export const RequestPasswordResetRequestSchema = z
  .object({
    email: z
      .email("The email is not a valid address")
      .openapi({ example: "sara@example.com" }),
  })
  .openapi("RequestPasswordResetRequest");

export type RequestPasswordResetRequest = z.infer<
  typeof RequestPasswordResetRequestSchema
>;

/**
 * The answer to a reset request, and it is always this one.
 *
 * **The same 202 goes out for an address that exists and for one that does not.**
 * Answering differently would turn this endpoint into a way of asking «is this person
 * registered here?», which is nobody's business but theirs. The user is told «if that
 * address is known, an email is on its way», and the server keeps the secret.
 */
export const PasswordResetRequestedSchema = z
  .object({
    ok: z.literal(true).openapi({
      description:
        "Always true. It says the request was taken, never whether the address is known.",
    }),
  })
  .openapi("PasswordResetRequested");

export type PasswordResetRequested = z.infer<
  typeof PasswordResetRequestedSchema
>;

/** Spending a reset token to set a new password. */
export const ResetPasswordRequestSchema = z
  .object({
    token: z.string().min(1, "The reset token is required").openapi({
      description: "The one time token the reset email carried",
    }),
    password: password("The new password. Never echoed back, never logged."),
  })
  .openapi("ResetPasswordRequest");

export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

/**
 * Changing the password of the signed in user.
 *
 * `currentPassword` is optional because an account that came in through a provider
 * has none to prove: it is setting a first password, not replacing one. The route
 * decides which case it is from `SessionUser.hasPassword`, and when there is a
 * password and it does not match, the answer is `wrong_password`.
 */
export const ChangePasswordRequestSchema = z
  .object({
    currentPassword: password(
      "The password in force, required only when the account already has one",
    ).optional(),
    newPassword: password("The password that takes its place"),
  })
  .openapi("ChangePasswordRequest");

export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

/**
 * The providers this deployment really has the keys for.
 *
 * Without keys the list comes back empty and the interface shows no «sign in with»
 * button at all: a button that cannot work is worse than no button.
 */
export const AuthProvidersSchema = z
  .object({
    providers: z.array(OAuthProviderSchema).openapi({
      description:
        "The providers configured on this server, in no particular order. Empty is a normal answer.",
      example: ["google"],
    }),
  })
  .openapi("AuthProviders");

export type AuthProviders = z.infer<typeof AuthProvidersSchema>;

/** The provider named in the path. */
export const OAuthProviderPathParamsSchema = z
  .object({ provider: OAuthProviderSchema })
  .openapi("OAuthProviderPathParams");

export type OAuthProviderPathParams = z.infer<
  typeof OAuthProviderPathParamsSchema
>;

/** Where the provider sends the user back once they have decided. */
export const OAuthStartQuerySchema = z
  .object({
    redirectUri: z.url("The redirect must be an absolute URL").openapi({
      description:
        "Where the provider sends the user back. The server accepts only the ones it knows.",
      example: "https://nutrevo.local/auth/callback/google",
    }),
  })
  .openapi("OAuthStartQuery");

export type OAuthStartQuery = z.infer<typeof OAuthStartQuerySchema>;

/** Where to send the user, and the `state` that will have to come back. */
export const OAuthStartSchema = z
  .object({
    authorizationUrl: z.url().openapi({
      description: "The page of the provider the user is sent to",
      example: "https://accounts.example.com/o/oauth2/v2/auth?client_id=...",
    }),
    state: z.string().min(1).openapi({
      description:
        "Opaque value to hand back in the callback. It is what ties the answer to this request.",
    }),
  })
  .openapi("OAuthStart");

export type OAuthStart = z.infer<typeof OAuthStartSchema>;

/** What comes back from the provider, traded for a session. */
export const OAuthCallbackRequestSchema = z
  .object({
    code: z.string().min(1).openapi({
      description: "The authorization code the provider handed the client",
    }),
    state: z.string().min(1).openapi({
      description: "The `state` of `startOAuth`, unchanged",
    }),
    redirectUri: z.url().openapi({
      description: "The very redirect the authorization was started with",
      example: "https://nutrevo.local/auth/callback/google",
    }),
  })
  .openapi("OAuthCallbackRequest");

export type OAuthCallbackRequest = z.infer<typeof OAuthCallbackRequestSchema>;
