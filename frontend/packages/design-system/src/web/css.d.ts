/**
 * A component imports its own stylesheet for its side effect; the bundler of the
 * application turns that import into a <link>. TypeScript needs to be told.
 */
declare module "*.css";
