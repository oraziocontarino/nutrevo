/**
 * Che cosa dice il mirino, e quando.
 *
 * La regola sotto ogni caso: la riga dice **che cosa sta succedendo**, mai il
 * meccanismo e mai un guasto su cui chi legge non può fare niente.
 * «Avvicinati» è una cosa da fare; «no_contrast» è una cosa che abbiamo
 * misurato.
 *
 * E **una chiave, uno stato**: il mirino parla solo mentre la fotocamera è
 * aperta; tutto il resto lo dice la schermata, dove c'è posto per dirlo.
 *
 * ## Il protocollo, qui, è la rotazione
 *
 * Fino al 20 dicembre 2026 questo file diceva «Tieni fermo» (`hold_still`) e
 * «Va bene così, resta fermo» (`holding`). Su un cilindro insegnava il gesto
 * sbagliato: tenuto fermo, il fronte mostra sempre la stessa fascia e la
 * ricetta non entra mai; e chi ruotava — il gesto giusto — sentiva «tieni
 * fermo» fotogramma dopo fotogramma. Le due chiavi sono tolte con il difetto;
 * al loro posto `rotate`, l'invito base del conto, e `turning`, la conferma
 * che il fotogramma sta andando bene **mentre** gira.
 */
import { describe, expect, it } from "vitest";
import { viewfinderStatus } from "./viewfinderStatus.js";

const base = {
  enabled: true,
  reader: "ready",
  phase: "collecting",
  frame: null,
} as const;

describe("viewfinderStatus", () => {
  it("non dice niente dove questa installazione non legge affatto", () => {
    // Non è un guasto, quindi non è una frase: una funzione che
    // un'installazione non ha non si scusa in un mirino.
    expect(viewfinderStatus({ ...base, enabled: false })).toBe("idle");
    expect(viewfinderStatus({ ...base, reader: "absent" })).toBe("idle");
  });

  it("invita a ruotare anche mentre il motore sta arrivando, perché il conto scorre lo stesso", () => {
    // Il motore è una riga del pannello, non del mirino: qui il mirino dice la
    // base del protocollo, che è vera qualunque sia lo stato del download.
    expect(viewfinderStatus({ ...base, reader: "preparing" })).toBe("rotate");
    expect(viewfinderStatus({ ...base, reader: "preparing_slowly" })).toBe(
      "rotate",
    );
  });

  it("dice che il lettore non riesce, prima di ogni altra cosa", () => {
    // Un lettore che non arriverà rende bugia ogni invito: «ruota» sottintende
    // che qualcosa stia raccogliendo.
    expect(
      viewfinderStatus({ ...base, reader: "unavailable", frame: "clear" }),
    ).toBe("unavailable");
  });

  it("dice troppo buio e avvicinati, che sono le due cose che chi legge può fare", () => {
    expect(viewfinderStatus({ ...base, frame: "too_dark" })).toBe("too_dark");
    expect(viewfinderStatus({ ...base, frame: "no_contrast" })).toBe(
      "move_closer",
    );
  });

  it("conferma la rotazione quando il fotogramma è buono", () => {
    // «Così, ruota lentamente»: è l'unica riga positiva, e arriva solo mentre
    // si raccoglie — che è il momento in cui la riga può essere vera.
    expect(viewfinderStatus({ ...base, frame: "clear" })).toBe("turning");
  });

  it("dice la base quando il conto scorre e un esito fotogramma non c'è ancora", () => {
    expect(viewfinderStatus({ ...base, frame: null })).toBe("rotate");
  });

  /**
   * L'avvio parla, ma non conferma: nei fotogrammi del suo secondo nessuno
   * entra nella raccolta, e «così» sopra un fotogramma buttato sarebbe una
   * bugia. Un esito cattivo, invece, si può già correggere.
   */
  it("durante l'avvio invita senza confermare", () => {
    expect(viewfinderStatus({ ...base, phase: "arming", frame: "clear" })).toBe(
      "rotate",
    );
    expect(
      viewfinderStatus({ ...base, phase: "arming", frame: "too_dark" }),
    ).toBe("too_dark");
    expect(viewfinderStatus({ ...base, phase: "arming" })).toBe("idle");
  });

  /**
   * Il difetto storico, in una riga di test.
   *
   * «Sto leggendo…» copriva due stati, e chi segnalava mandava uno screenshot
   * che diceva «sto lavorando» mentre non lavorava nessuno. Fuori dalla
   * fotocamera aperta il mirino tace: a fotocamera chiusa non c'è un mirino su
   * cui scrivere, e «ricerca in corso» è un pannello, non una riga.
   */
  it("tace in ogni fase che non sia l'avvio o la raccolta", () => {
    for (const phase of ["idle", "recognising", "done", "failed"] as const) {
      expect(viewfinderStatus({ ...base, phase, frame: "clear" })).toBe("idle");
    }
  });
});
