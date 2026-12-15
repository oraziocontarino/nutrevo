/**
 * The web `autoComplete` token → what React Native understands.
 *
 * The prop stays `autoComplete?: string` so the two platforms are written the
 * same way, but React Native accepts a closed union, not any HTML token. This
 * table is the translation; an unknown token resolves to `undefined` and the
 * prop is simply not passed — no `as`, no crash, no wrong hint.
 *
 * Internal: not exported from `index.ts`.
 */
import type { TextInputProps } from "react-native";

type AutoCompleteValue = NonNullable<TextInputProps["autoComplete"]>;

const TOKENS: Readonly<Record<string, AutoCompleteValue>> = {
  off: "off",
  name: "name",
  "given-name": "given-name",
  "family-name": "family-name",
  username: "username",
  email: "email",
  password: "password",
  "current-password": "current-password",
  "new-password": "new-password",
  "one-time-code": "one-time-code",
  tel: "tel",
  "street-address": "street-address",
  "postal-code": "postal-code",
  country: "country",
  url: "url",
};

export const toAutoComplete = (
  token: string | undefined,
): AutoCompleteValue | undefined =>
  token === undefined ? undefined : TOKENS[token];
