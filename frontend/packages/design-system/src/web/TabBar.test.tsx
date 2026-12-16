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
 * Le quattro destinazioni del guscio web, nei due stati della sessione. Solo
 * l'ultima cambia: da ospite «I miei prodotti» non si disegna affatto e al suo
 * posto c'è la via d'ingresso. Sono quattro in tutt'e due i casi, ed è
 * esattamente il motivo per cui il riempimento serve.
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
])("la TabBar con quattro destinazioni, %s", (_name, isAuthenticated) => {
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

  it("conta quattro voci vere: il riempimento non è una destinazione", () => {
    renderBar();
    // Per ruolo, che è il conto che fa anche chi naviga da tastiera o con uno
    // screen reader: il quinto spazio è `aria-hidden`, quindi non si vede qui.
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(slots()[4]?.getAttribute("aria-hidden")).toBe("true");
    // E non ha niente dentro: né etichetta, né icona, né qualcosa da premere.
    expect(slots()[4]?.textContent).toBe("");
  });
});

describe("la TabBar con un numero dispari di destinazioni", () => {
  it("non aggiunge niente: il centro è già un posto", () => {
    render(
      <TabBar
        label="Navigazione principale"
        items={[
          ...destinations(true),
          { key: "profile", label: "Profilo", icon: "user", href: "/profilo" },
        ]}
        selectedKey="scan"
      />,
    );
    const drawn = slots();
    expect(drawn).toHaveLength(5);
    expect(drawn[2]?.textContent).toContain(SCAN);
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });
});
