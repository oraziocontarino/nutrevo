/** @vitest-environment jsdom */
/**
 * What a `Menu` is called, asserted rather than assumed.
 *
 * This file exists because of a prop that did nothing. `Menu` used to take a
 * `label`, documented «the accessible name of the menu itself», and wrote it to
 * `aria-label` on the RAC `Menu`. But `MenuTrigger` already gives the menu an
 * `aria-labelledby` pointing at the trigger, and when an element carries both,
 * ARIA says `aria-labelledby` wins. The menu was therefore called after its
 * trigger — «Accedi» — while the code, the type and the call sites all said
 * «Account». Nothing was broken on screen, which is why it survived: an end to
 * end test had to work around it before anybody looked.
 *
 * The prop is gone, and these tests hold the real rule in place: a menu is
 * named by the control that opens it, so that control needs a name worth
 * reading. Rendering is the only way to ask — the name is computed from the
 * tree react-aria builds, not from anything visible in this package's source.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { Menu } from "./Menu";

afterEach(cleanup);

const TRIGGER_NAME = "Orazio Contarino";

/** Renders the account menu of the web shell and opens it. */
const openMenu = (): HTMLElement => {
  render(
    <Menu
      trigger={<Button variant="ghost">{TRIGGER_NAME}</Button>}
      items={[
        { key: "profile", label: "Profilo", icon: "user" },
        { key: "logout", label: "Esci", icon: "logout", isDestructive: true },
      ]}
      onAction={() => undefined}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: TRIGGER_NAME }));
  return screen.getByRole("menu");
};

describe("an open Menu", () => {
  it("is named by the control that opened it", () => {
    openMenu();
    expect(screen.getByRole("menu", { name: TRIGGER_NAME })).toBeInstanceOf(
      HTMLElement,
    );
  });

  it("carries the label react-aria points at, and no second one of its own", () => {
    const menu = openMenu();
    // The assertion that caught the dead prop: with `aria-label` also set, this
    // attribute was present and silently outranked by `aria-labelledby`.
    expect(menu.getAttribute("aria-label")).toBeNull();
    const labelledBy = menu.getAttribute("aria-labelledby");
    expect(labelledBy).not.toBeNull();
    expect(document.getElementById(labelledBy ?? "")).toHaveProperty(
      "textContent",
      TRIGGER_NAME,
    );
  });

  it("holds its entries, each reachable by its own name", () => {
    openMenu();
    expect(screen.getByRole("menuitem", { name: "Profilo" })).toBeInstanceOf(
      HTMLElement,
    );
    expect(screen.getByRole("menuitem", { name: "Esci" })).toBeInstanceOf(
      HTMLElement,
    );
  });

  it("hands the key of the pressed entry back, not its label", () => {
    const pressed: string[] = [];
    render(
      <Menu
        trigger={<Button variant="ghost">{TRIGGER_NAME}</Button>}
        items={[{ key: "logout", label: "Esci" }]}
        onAction={(key) => pressed.push(key)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: TRIGGER_NAME }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Esci" }));
    expect(pressed).toEqual(["logout"]);
  });
});

/**
 * The trigger the web shell puts in the top bar of a phone: the circle alone,
 * because that is all the bar has room for. It is the one shape where the rule
 * above cannot be read off the source — `aria-labelledby` points at a button
 * whose text content is empty, and the name has to come from that button's own
 * `aria-label`, through `Avatar` being `aria-hidden` without a `label`. Two
 * plausible mistakes (no name at all, or the initials as the name) both look
 * fine on screen, so the computed name is read back here instead of deduced.
 */
describe("a Menu opened by an avatar with no visible name", () => {
  const openAvatarMenu = (): void => {
    render(
      <Menu
        trigger={
          <Button variant="ghost" size="sm" aria-label={TRIGGER_NAME}>
            <Avatar initials="OC" size="sm" />
          </Button>
        }
        items={[{ key: "profile", label: "Profilo", icon: "user" }]}
        onAction={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: TRIGGER_NAME }));
  };

  it("is named after the reader", () => {
    openAvatarMenu();
    expect(screen.getByRole("menu", { name: TRIGGER_NAME })).toBeInstanceOf(
      HTMLElement,
    );
  });

  it("does not let the initials stand in for the name", () => {
    openAvatarMenu();
    expect(screen.queryByRole("menu", { name: "OC" })).toBeNull();
    expect(screen.queryByRole("img", { name: "OC" })).toBeNull();
  });
});
