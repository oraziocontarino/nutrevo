/**
 * The two deliveries that exist today, and the line that separates them.
 *
 * `console` is a deliberate exception to «no token in any log», so what is tested is
 * exactly the shape of that exception: it prints a usable link, it says out loud
 * what it is, and the configuration refuses to pair it with production.
 */
import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig } from "../config.js";
import {
  consolePasswordResetDelivery,
  noopPasswordResetDelivery,
} from "./passwordResetDelivery.js";

const MESSAGE = {
  email: "sara@example.com",
  displayName: "Sara",
  token: "un-selettore.un-segreto",
  expiresAt: new Date("2026-03-14T09:00:00.000Z"),
};

/** A configuration that needs nothing from the machine the test runs on. */
function configWith(env: Record<string, string>) {
  return parseConfig({
    NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo_unused",
    ...env,
  });
}

describe("the delivery that drops the message", () => {
  it("is the default, and writes nothing anywhere", () => {
    expect(configWith({ NODE_ENV: "test" }).passwordReset.delivery).toBe(
      "none",
    );
    expect(() => noopPasswordResetDelivery().send(MESSAGE)).not.toThrow();
  });
});

describe("the delivery that prints on the terminal", () => {
  /** Collects what would have gone to standard output. */
  function captured() {
    const lines: string[] = [];
    return {
      lines,
      delivery: consolePasswordResetDelivery({
        linkBase: "https://localhost:8445/auth/password/reset",
        write: (line) => lines.push(line),
      }),
    };
  }

  it("prints a link that carries the token, which is the whole point of it", async () => {
    const { lines, delivery } = captured();
    await delivery.send(MESSAGE);

    const printed = lines.join("");
    expect(printed).toContain(
      "https://localhost:8445/auth/password/reset?token=",
    );
    expect(printed).toContain(encodeURIComponent(MESSAGE.token));
    expect(printed).toContain(MESSAGE.email);
  });

  it("says what it is, so nobody meets it by surprise", async () => {
    const { lines, delivery } = captured();
    await delivery.send(MESSAGE);

    expect(lines.join("")).toContain("development only");
  });

  it("is refused outright under NODE_ENV=production", () => {
    // A refusal and not a warning: a protection that can be left switched on in
    // production by forgetting about it is not a protection.
    expect(() =>
      configWith({
        NODE_ENV: "production",
        NUTREVO_PASSWORD_RESET_DELIVERY: "console",
      }),
    ).toThrow(ConfigError);
  });

  it("is allowed where it belongs", () => {
    expect(
      configWith({
        NODE_ENV: "development",
        NUTREVO_PASSWORD_RESET_DELIVERY: "console",
      }).passwordReset.delivery,
    ).toBe("console");

    // And `none` boots in production, which is what a deployment without a mailer
    // has to do today.
    expect(
      configWith({
        NODE_ENV: "production",
        NUTREVO_PASSWORD_RESET_DELIVERY: "none",
      }).passwordReset.delivery,
    ).toBe("none");
  });
});
