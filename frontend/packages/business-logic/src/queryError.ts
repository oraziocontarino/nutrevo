/**
 * The error shape every RTK Query hook of `@nutrevo/api-client` reports.
 *
 * It is read off one of those hooks instead of being imported from
 * `@reduxjs/toolkit`: the toolkit belongs to `api-client`, and a type alias is not a
 * reason to make it a dependency of this package too.
 */
import type { useGetHealthQuery } from "@nutrevo/api-client";

/** What an RTK Query hook puts in `error`, whatever went wrong. */
export type QueryError = NonNullable<
  ReturnType<typeof useGetHealthQuery>["error"]
>;
