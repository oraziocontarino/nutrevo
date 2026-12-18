/**
 * Che cosa dice il mirino, e quando.
 *
 * La regola sotto ogni caso: la riga dice **che cosa sta succedendo**, mai il
 * meccanismo e mai un guasto su cui chi legge non può fare niente.
 * «Avvicinati» è una cosa da fare; «no_contrast» è una cosa che abbiamo
 * misurato.
 *
 * E una regola nuova, perché la sua assenza è costata una diagnosi: **una
 * chiave, uno stato**. Il mirino parla solo mentre la fotocamera è aperta e il
 * conto scorre; tutto il resto lo dice la schermata, dove c'è posto per dirlo.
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

  it("tace sul motore che sta arrivando, perché il conto lo dice già", () => {
    // Il conto alla rovescia è visibile e sta mostrando che qualcosa succede:
    // una seconda riga sull'attesa sarebbe una di troppo.
    expect(viewfinderStatus({ ...base, reader: "preparing" })).toBe("idle");
  });

  it("tace anche sul motore lento: di quello parla il pannello, dopo", () => {
    // Cinque secondi di raccolta finiscono prima che un'attesa diventi lunga, e
    // a fotocamera chiusa è la schermata a dire a che punto siamo.
    expect(viewfinderStatus({ ...base, reader: "preparing_slowly" })).toBe(
      "idle",
    );
  });

  it("dice che il lettore non riesce, prima di ogni altra cosa", () => {
    expect(
      viewfinderStatus({ ...base, reader: "unavailable", frame: "still" }),
    ).toBe("unavailable");
  });

  it("dice troppo buio, avvicinati e tieni fermo", () => {
    expect(viewfinderStatus({ ...base, frame: "too_dark" })).toBe("too_dark");
    expect(viewfinderStatus({ ...base, frame: "no_contrast" })).toBe(
      "move_closer",
    );
    expect(viewfinderStatus({ ...base, frame: "moving" })).toBe("hold_still");
  });

  it("dice che va bene così quando il fotogramma viene tenuto", () => {
    expect(viewfinderStatus({ ...base, frame: "still" })).toBe("holding");
  });

  /**
   * Il difetto, in una riga di test.
   *
   * «Sto leggendo…» copriva due stati: una lettura in volo e un fotogramma
   * fermo con nessuno che faceva niente. Chi segnalava mandava uno screenshot
   * che diceva «sto lavorando» mentre non lavorava nessuno, e la diagnosi è
   * stata sbagliata due volte. Fuori dalla raccolta il mirino tace.
   */
  it("tace in ogni fase che non sia la raccolta", () => {
    for (const phase of ["idle", "recognising", "done", "failed"] as const) {
      expect(viewfinderStatus({ ...base, phase, frame: "still" })).toBe("idle");
    }
  });
});
