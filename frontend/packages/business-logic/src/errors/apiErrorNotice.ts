/**
 * How long a notice about a failed request stays before it goes on its own.
 *
 * Both applications queue the events of `onApiError` and drop each one after the
 * same delay. It is a number, not a sentence, and it is the same on a phone and in
 * a browser: it belongs here, next to the listener, and not in either shell.
 */
export const API_ERROR_DISMISS_AFTER_MS = 8_000;
