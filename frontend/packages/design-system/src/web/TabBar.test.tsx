/** @vitest-environment jsdom */
/**
 * Gli spazi della barra sono dispari, e «Scansiona» è quello di mezzo.
 *
 * Questo file esiste perché la regola si era persa. Le destinazioni del web
 * erano scese a quattro e «Scansiona» — l'unica disegnata più in grande, perché
 * il codice a barre è una via d'ingresso di primo livello — era finita appena a
 * destra del centro, cioè nel posto di una voce qualunque. Un commento che
 * dicesse «tenetele dispari» non avrebbe fermato il prossimo che ne toglie una:
 * il conteggio si misura, non si raccomanda.
 *
 * Le due asserzioni che contano sono una positiva e una negativa, e servono
 * tutt'e due. Il centro è il centro solo se gli spazi sono dispari; e il
 * riempimento è legittimo solo se **non** è una voce — niente nome, niente
 * fuoco, fuori dall'albero di accessibilità. Un tab vuoto e senza nome letto da
 * uno screen reader sarebbe peggio del disallineamento che risolve, quindi il
 * conto delle voci vere si fa per ruolo e deve restare quello di prima.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TabBar, type TabBarItem } from "./TabBar";

afterEach(cleanup);

const SCAN = "Scansiona";

/**
 * Le cinque destinazioni del guscio web, nei due stati della sessione. Cambia solo la
 * quarta: da ospite «I miei prodotti» non si disegna affatto e al suo posto c'è la
 * via d'ingresso. «Profilo» è la quinta in tutt'e due i casi: cinque, cioè dispari,
 * ed è per questo che il riempimento non serve più.
 */
const destinations = (isAuthenticated: boolean): readonly TabBarItem[] => [
  { key: "search", label: "Cerca", icon: "search", href: "/cerca" },
  {
    key: "rankings",
    label: "Classifiche",
    icon: "ranking",
    href: "/classifiche",
  },
  { key: "scan", label: SCAN, icon: "scan", href: "/scansiona" },
  isAuthenticated
    ? {
        key: "mine",
        label: "I miei prodotti",
        icon: "history",
        href: "/i-miei-prodotti",
      }
    : { key: "login", label: "Accedi", icon: "login", href: "/accesso" },
  { key: "profile", label: "Profilo", icon: "user", href: "/profilo" },
];

/** Gli spazi disegnati, riempimento compreso: i figli della lista. */
const slots = (): readonly Element[] => {
  const list = screen.getByRole("navigation").querySelector("ul");
  if (list === null) {
    throw new Error("La TabBar non ha disegnato la sua lista.");
  }
  return [...list.children];
};

describe.each([
  ["da autenticato", true],
  ["da ospite", false],
])(
  "la TabBar con le cinque destinazioni del web, %s",
  (_name, isAuthenticated) => {
    const renderBar = (): void => {
      render(
        <TabBar
          label="Navigazione principale"
          items={destinations(isAuthenticated)}
          selectedKey="scan"
        />,
      );
    };

    it("disegna cinque spazi e mette «Scansiona» in quello centrale", () => {
      renderBar();
      const drawn = slots();
      expect(drawn).toHaveLength(5);
      expect(drawn[2]?.textContent).toContain(SCAN);
    });

    it("non disegna nessun riempimento: i cinque spazi sono cinque voci", () => {
      renderBar();
      expect(screen.getAllByRole("link")).toHaveLength(5);
      expect(
        slots().filter((slot) => slot.getAttribute("aria-hidden") === "true"),
      ).toHaveLength(0);
      // Ogni spazio ha un nome: nessuno è vuoto.
      for (const slot of slots()) {
        expect(slot.textContent).not.toBe("");
      }
    });
  },
);

describe("la regola degli spazi dispari, che vive in `slotsFor`", () => {
  it("con quattro destinazioni aggiunge un riempimento che non è una voce", () => {
    render(
      <TabBar
        label="Navigazione principale"
        items={destinations(true).slice(0, 4)}
        selectedKey="scan"
      />,
    );
    const drawn = slots();
    expect(drawn).toHaveLength(5);
    expect(drawn[2]?.textContent).toContain(SCAN);
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(drawn[4]?.getAttribute("aria-hidden")).toBe("true");
    expect(drawn[4]?.textContent).toBe("");
  });

  it("con sei ne aggiunge uno solo, e il centro resta un posto", () => {
    render(
      <TabBar
        label="Navigazione principale"
        items={[
          ...destinations(true),
          { key: "more", label: "Altro", icon: "menu", href: "/altro" },
        ]}
        selectedKey="scan"
      />,
    );
    expect(slots()).toHaveLength(7);
    expect(screen.getAllByRole("link")).toHaveLength(6);
  });
});
