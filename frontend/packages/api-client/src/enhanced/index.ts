/**
 * The public face of the REST client: the hooks a component is allowed to import.
 * Re-exports only — the lint forbids reaching `src/generated/` from anywhere but here.
 */
export * from "./health";
export * from "./capabilities";
export * from "./auth";
export * from "./products";
export * from "./lookups";
export * from "./reviewEdits";
export * from "./productReports";
export * from "./admin";
export * from "./rankings";
export * from "./me";
export * from "./pets";
export * from "./scan";
export * from "./tags";
