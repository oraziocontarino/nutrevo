/**
 * How a reset link reaches the person who asked for it.
 *
 * **There is no mailer in this project yet**, and inventing one was not this task.
 * What is here is the port it will plug into: `requestPasswordReset` mints the token
 * and hands it to a delivery, and the delivery decides what to do with it. The
 * default does nothing, on purpose — a reset asked for today is simply not delivered,
 * and that is visible rather than pretended.
 *
 * Two rules the port exists to keep, whatever is plugged in later:
 *
 *  - **the token is handed over once, in memory, and is never written down.** Not in
 *    a log line, not even truncated, not in the ledger, not in a problem detail. The
 *    database holds a selector and a `scrypt` hash, nothing that can be spent;
 *  - the delivery is told **nothing about whether the address was known**: it is only
 *    ever called when it was, and the route answers the same `202` either way.
 *
 * `console` is the one deliberate exception to the first rule, and it is written down
 * here so it cannot be mistaken for an oversight: see below.
 */

/** What a delivery is told. */
export interface PasswordResetMessage {
  readonly email: string;
  readonly displayName: string;
  /** Plain, and good once. Never log it, never store it, never echo it. */
  readonly token: string;
  readonly expiresAt: Date;
}

/** How a reset link travels. */
export interface PasswordResetDelivery {
  send(message: PasswordResetMessage): Promise<void>;
}

/**
 * The delivery of a deployment that has no mailer: it drops the message.
 *
 * It does not log the token, and it does not log the address either — an operator
 * reading the log of a service must not be able to reconstruct who asked for a reset
 * and when.
 */
export function noopPasswordResetDelivery(): PasswordResetDelivery {
  return {
    async send() {
      return undefined;
    },
  };
}

/**
 * The delivery that prints the reset link on the terminal of the backend.
 *
 * **This writes a live reset token to standard output, and that is a deliberate
 * exception to the rule «no token in any log».** It is written down here so nobody
 * later reads it as a slip:
 *
 *  - without it the «forgot my password» round is mounted but **not walkable** by a
 *    person — there is no mailer, so the link reaches nobody and the feature only
 *    looks as if it works, which is worse than not having it;
 *  - it is **not** the default: `NUTREVO_PASSWORD_RESET_DELIVERY=console` has to be
 *    asked for. Whoever does not choose exposes nothing;
 *  - it **cannot survive the move to production**: `parseConfig` refuses to boot
 *    with `NODE_ENV=production` and this delivery. A protection that can be left on
 *    by mistake is not a protection, so it is a refusal and not a warning;
 *  - whoever can read the standard output of the backend process is already on the
 *    machine that holds the database connection. On a development laptop that is the
 *    developer. Anywhere else, the refusal above applies.
 *
 * The day a real mailer arrives it is a third implementation of this port and
 * nothing else changes.
 */
export interface ConsoleDeliveryOptions {
  /** Where the link points: the page of the web app that spends the token. */
  readonly linkBase: string;
  /** Where the line goes. Replaced by the tests; never by production code. */
  readonly write?: (line: string) => void;
}

/** Builds it. Only reachable through an explicit configuration. */
export function consolePasswordResetDelivery(
  options: ConsoleDeliveryOptions,
): PasswordResetDelivery {
  const write =
    options.write ??
    ((line: string) => {
      // `process.stdout`, not the logger: this line has to be readable whatever the
      // log level and whatever the formatter, and it must not end up inside a JSON
      // record that some collector might ship somewhere.
      process.stdout.write(line);
    });

  return {
    async send(message) {
      const link = new URL(options.linkBase);
      link.searchParams.set("token", message.token);

      write(
        [
          "",
          "┌─ nutrevo — password reset (NUTREVO_PASSWORD_RESET_DELIVERY=console)",
          `│  to:      ${message.email}`,
          `│  expires: ${message.expiresAt.toISOString()}`,
          `│  link:    ${link.toString()}`,
          "└─ this is development only: the link above is a live credential",
          "",
        ].join("\n"),
      );
    },
  };
}

/** A delivery that keeps what it was given, for the tests. */
export interface RecordingPasswordResetDelivery extends PasswordResetDelivery {
  /** The messages handed over, in order. */
  readonly sent: PasswordResetMessage[];
  /** The most recent one, or `undefined` when nothing was sent. */
  last(): PasswordResetMessage | undefined;
}

/** Builds one. Only ever used by a test. */
export function recordingPasswordResetDelivery(): RecordingPasswordResetDelivery {
  const sent: PasswordResetMessage[] = [];

  return {
    sent,
    last: () => sent.at(-1),
    async send(message) {
      sent.push(message);
    },
  };
}
