/** Motion, in milliseconds. `instant` exists so reduced motion has a value to use. */
export const durations = {
  instant: 0,
  fast: 120,
  normal: 200,
  slow: 320,
} as const;

export type Durations = typeof durations;
