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
  })
  .openapi("SessionUser");

export type SessionUser = z.infer<typeof SessionUserSchema>;

/** The least a password must be, checked the same way by the form and by the route. */
export const MIN_PASSWORD_LENGTH = 8;

/** The credentials of a user signing in. */
export const LoginRequestSchema = z
  .object({
    email: z
      .email("The email is not a valid address")
      .openapi({ example: "sara@example.com" }),
    password: z
      .string()
      .min(
        MIN_PASSWORD_LENGTH,
        `The password is at least ${String(MIN_PASSWORD_LENGTH)} characters`,
      )
      .openapi({
        description: "Never echoed back, never logged",
        example: "una-password",
      }),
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
