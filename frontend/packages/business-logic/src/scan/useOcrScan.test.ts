/**
 * Il conto alla rovescia, e le quattro regole che spendono o non spendono.
 *
 * Le metà pure si provano accanto — `frameGate.test.ts` per «questo fotogramma
 * è buono», `sharpness.test.ts` per «quale è a fuoco», `mergeReadings.test.ts`
 * per «su che cosa sono d'accordo», `textGate.test.ts` per «vale la pena
 * pagarlo», `scanPhase.test.ts` per «nessuna fase resta appesa». Qui resta
 * quello che solo l'hook può sbagliare: che cinque secondi di raccolta
 * comprino **una** chiamata e non dodici, che si leggano i fotogrammi più
 * nitidi e non gli ultimi arrivati, che a zero la fotocamera si chiuda, che un
 * codice a barre interrompa tutto e vinca, e che da nessuna parte si resti ad
 * aspettare per sempre.
 *
 * Nessun test aspetta davvero: l'orologio è quello di Vitest, i fotogrammi
 * portano gli istanti che il test sceglie, e ogni promessa viene portata a
 * termine di proposito.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { DETAIL_SIDE } from "./sharpness.js";
import type { Reading } from "./ocrContract.js";
import { ARM_WINDOW_MS, COLLECT_WINDOW_MS } from "./scanPhase.js";
import type { ScanGeometry } from "./diagnostics.js";
import {
  PREPARE_DEADLINE_MS,
  PREPARE_SLOW_MS,
  READ_DEADLINE_MS,
  READINGS_PER_SCAN,
  useOcrScan,
  type CapturedFrame,
  type CapturedPicture,
} from "./useOcrScan.js";

/** Un fotogramma con della stampa dentro, che il cancello lascia passare. */
const printed = (shift = 0): readonly number[] =>
  Array.from({ length: 64 }, (_unused, index) =>
    (index + shift) % 2 === 0 ? 30 : 210,
  );

/** Un fotogramma troppo buio per contenere qualcosa. */
const dark: readonly number[] = Array.from({ length: 64 }, () => 8);

/**
 * La griglia di dettaglio di una cattura, con l'energia di bordo che `focus`
 * chiede. Monotona di proposito: `focus` più grande è un'immagine più nitida,
 * così un test può dire quale fotogramma deve vincere senza sapere che cosa
 * calcola la misura.
 */
const detailOf = (focus: number): readonly number[] =>
  Array.from({ length: DETAIL_SIDE * DETAIL_SIDE }, (_unused, index) =>
    (index % DETAIL_SIDE) % 3 === 0 ? 128 - focus : 128 + focus,
  );

/** Una lettura, come la consegna il riconoscitore. */
const says = (text: string, confidence = 90): Reading => ({
  text,
  words: text
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .map((word) => ({ text: word, confidence })),
});

const RAW = "PURlNA 0NE ADUIT CHICKEN crocchette gatto";

const REFINEMENT = {
  text: "Purina One Adult Chicken",
  brand: "Purina One",
  name: "Adult Chicken",
  confidence: 0.92,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Monta l'hook con un lettore guidato dal test. */
function mount(options: {
  readonly read?: (uri: string) => Promise<Reading | null>;
  readonly route?: (request: RecordedRequest) => Response | undefined;
  readonly enabled?: boolean;
  readonly prepare?: () => Promise<"ready" | "absent" | "unavailable">;
  readonly diagnostics?: boolean;
}) {
  const calls = installFetch(options.route ?? (() => json(REFINEMENT)));

  const read = options.read ?? (async () => says(RAW));

  const rendered = renderHookWithStore(() =>
    useOcrScan({
      enabled: options.enabled ?? true,
      recognize: read,
      // Un lettore che c'è e basta, se il test non parla d'altro. Quello della
      // piattaforma proverebbe a scaricare `tesseract.js` da una rete che
      // nessun test ha.
      prepare: options.prepare ?? (async () => "ready"),
      diagnostics: options.diagnostics ?? false,
    }),
  );

  return { ...rendered, calls };
}

/** I raffinamenti, fra tutto quello che il client ha spedito. */
const refinements = (calls: readonly RecordedRequest[]) =>
  calls.filter((call) => call.path === "/api/scan/refinements");

interface FedFrame {
  readonly luma: readonly number[];
  readonly at: number;
  readonly uri?: string;
  readonly focus?: number;
  readonly geometry?: ScanGeometry;
}

/**
 * Dà in pasto una sequenza di fotogrammi, portando l'orologio su ognuno.
 *
 * **Fa scorrere i timer invece di spostare l'orologio e basta**, perché da
 * quando esiste la fase di avvio il tempo fra un fotogramma e l'altro fa
 * succedere qualcosa: il secondo di «l'analisi partirà a breve» scade da sé, e
 * un test che spostasse soltanto `Date.now()` resterebbe in avvio per sempre.
 */
async function feed(
  onFrame: (frame: CapturedFrame) => void,
  frames: readonly FedFrame[],
) {
  for (const frame of frames) {
    await act(async () => {
      const ahead = frame.at - Date.now();
      if (ahead > 0) await vi.advanceTimersByTimeAsync(ahead);
      else vi.setSystemTime(frame.at);
      const picture: CapturedPicture = {
        imageUri: frame.uri ?? `data:frame-${String(frame.at)}`,
        detail: detailOf(frame.focus ?? 40),
      };
      onFrame({
        luma: frame.luma,
        capture: () => picture,
        ...(frame.geometry === undefined
          ? {}
          : { geometry: () => frame.geometry ?? null }),
      });
      await Promise.resolve();
    });
  }
}

/** Fa scadere i cinque secondi dichiarati. */
async function countdownToZero() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(COLLECT_WINDOW_MS + 500);
  });
}

/**
 * Una mano che gira per tutta la finestra: dodici fotogrammi a 4 Hz.
 *
 * Con lo sweep non c'è più un «primo fotogramma mosso per definizione»: ogni
 * fotogramma con stampa e luce entra in candida, e la selezione per nitidezza
 * nei bucket decide. Le miniature qui sono identiche solo perché al test non
 * interessa il mosso — interessa chi vince la classifica.
 */
const steadyFrames = (): readonly FedFrame[] => {
  const steady = printed();

  return Array.from({ length: 12 }, (_unused, index) => ({
    luma: steady,
    at: index * 250,
  }));
};

describe("useOcrScan", () => {
  it("non compra niente finché il conto non è finito", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result, calls } = mount({ read });

    await feed(result.current.onFrame, steadyFrames());

    expect(result.current.phase).toBe("collecting");
    expect(read).not.toHaveBeenCalled();
    expect(refinements(calls)).toHaveLength(0);
  });

  it("mostra i secondi che mancano, e partono da cinque", async () => {
    const { result } = mount({});

    await feed(result.current.onFrame, [{ luma: printed(), at: 0 }]);
    // Il primo fotogramma apre l'avvio, non il conto: i cinque secondi
    // cominciano dopo, ed è esattamente la cosa che questa fase esiste per
    // fare.
    expect(result.current.phase).toBe("arming");
    expect(result.current.secondsLeft).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ARM_WINDOW_MS);
    });

    expect(result.current.phase).toBe("collecting");
    expect(result.current.secondsLeft).toBe(COLLECT_WINDOW_MS / 1000);
  });

  it("a zero chiude la fotocamera e compra un raffinamento solo", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result, calls } = mount({ read });

    await feed(result.current.onFrame, steadyFrames());
    expect(result.current.isCameraWanted).toBe(true);

    await countdownToZero();

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
    // Più fotogrammi letti, **una** chiamata: leggere è gratis e sul
    // dispositivo, mettere in ordine le parole no.
    expect(read.mock.calls.length).toBeGreaterThan(1);
    expect(read.mock.calls.length).toBeLessThanOrEqual(READINGS_PER_SCAN);
    expect(result.current.isCameraWanted).toBe(false);
    expect(result.current.phase).toBe("done");
  });

  it("legge i fotogrammi più nitidi della raccolta, non gli ultimi", async () => {
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    const focusByIndex = [20, 90, 15, 10, 25, 12, 88, 11];
    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      ...focusByIndex.map((focus, index) => ({
        luma: steady,
        at: ARM_WINDOW_MS + 250 + index * 250,
        uri: `data:focus-${String(focus)}`,
        focus,
      })),
    ]);
    await countdownToZero();

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => call[0]);
    expect(asked).toContain("data:focus-90");
    expect(asked).toContain("data:focus-88");
    expect(asked).not.toContain("data:focus-10");
  });

  it("tiene i fotogrammi in movimento e scarta solo buio e vuoto", async () => {
    // Il difetto, scritto come asserzione: prima chi ruota — il gesto giusto su
    // un cilindro — otteneva zero fotogrammi. Ora la rotazione È la raccolta;
    // fuori restano soltanto i due motivi che il movimento non c'entra.
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();
    const wall: readonly number[] = Array.from({ length: 64 }, () => 200);

    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      // Buio: non si raccoglie, per quanto nitido lo dica la griglia.
      { luma: dark, at: ARM_WINDOW_MS + 250, uri: "data:dark", focus: 99 },
      // Vuoto: una parete illuminata, nessuna stampa.
      { luma: wall, at: ARM_WINDOW_MS + 450, uri: "data:wall", focus: 99 },
      // Mosso: la confezione che gira. È il fotogramma giusto.
      {
        luma: printed(1),
        at: ARM_WINDOW_MS + 650,
        uri: "data:turn-1",
        focus: 50,
      },
      {
        luma: printed(3),
        at: ARM_WINDOW_MS + 850,
        uri: "data:turn-2",
        focus: 50,
      },
    ]);
    await countdownToZero();

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => call[0]);
    expect(asked).not.toContain("data:dark");
    expect(asked).not.toContain("data:wall");
    expect(asked).toContain("data:turn-1");
    expect(asked).toContain("data:turn-2");
  });

  it("le letture coprono angoli diversi: uno per bucket, prima della classifica globale", async () => {
    // La bucketizzazione è tutta qui: una classifica per sola nitidezza
    // leggerebbe quattro volte l'inizio del giro — lo stesso angolo, nitido —
    // e la ricetta rimarebbe dietro. Un fotogramma per fetta di tempo, finché
    // ce ne sono, e solo dopo si risale per nitidezza.
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    const frames: FedFrame[] = [{ luma: steady, at: 0 }];
    for (const [index, focus] of [95, 90, 85, 80].entries()) {
      frames.push({
        luma: steady,
        at: ARM_WINDOW_MS + 250 + index * 200,
        uri: `data:b0-${String(focus)}`,
        focus,
      });
    }
    for (const [index, focus] of [60, 55, 50, 45].entries()) {
      frames.push({
        luma: steady,
        at: ARM_WINDOW_MS + 4_000 + index * 250,
        uri: `data:b3-${String(focus)}`,
        focus,
      });
    }
    await feed(result.current.onFrame, frames);
    await countdownToZero();

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => String(call[0]));
    expect(asked.some((uri) => uri.startsWith("data:b3-"))).toBe(true);
    expect(asked).toContain("data:b0-95");
  });

  it("in un bucket stanno solo i tre più nitidi", async () => {
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    // Cinque fotogramma buoni tutti nella stessa fetta di 1,25 s: ne restano
    // tre, e sono i più a fuoco — gli altri due sono il «fuori bucket» che il
    // pannello di diagnostica dovrà saper contare.
    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      { luma: steady, at: ARM_WINDOW_MS + 250, uri: "data:f10", focus: 10 },
      { luma: steady, at: ARM_WINDOW_MS + 450, uri: "data:f20", focus: 20 },
      { luma: steady, at: ARM_WINDOW_MS + 650, uri: "data:f30", focus: 30 },
      { luma: steady, at: ARM_WINDOW_MS + 850, uri: "data:f40", focus: 40 },
      { luma: steady, at: ARM_WINDOW_MS + 1_050, uri: "data:f50", focus: 50 },
    ]);
    await countdownToZero();

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => call[0]);
    expect(read).toHaveBeenCalledTimes(3);
    expect(asked).toContain("data:f50");
    expect(asked).not.toContain("data:f10");
    expect(asked).not.toContain("data:f20");
  });

  it("manda quello su cui le letture sono d'accordo", async () => {
    const readings = [
      says("PURlNA ONE ADULT CHICKEN", 55),
      says("PURINA ONE ADULT CHICKEN", 55),
      says("PURlNA ONE ADULT CHICKEN", 20),
    ];
    let next = 0;
    const { result, calls } = mount({
      read: async () => readings[next++] ?? null,
    });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
    const sent: unknown = refinements(calls).at(0)?.body;
    const text =
      typeof sent === "object" && sent !== null
        ? String(Reflect.get(sent, "text"))
        : "";
    expect(text).toContain("ONE ADULT CHICKEN");
  });

  it("dice che non è riuscito a leggere, invece di restare appeso", async () => {
    const { result, calls } = mount({ read: async () => null });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(result.current.failure).toBe("unreadable");
    // Una raccolta illeggibile costa delle letture, non una chiamata.
    expect(refinements(calls)).toHaveLength(0);
  });

  it("non raccoglie niente se non arriva un fotogramma buono, e lo dice", async () => {
    const { result } = mount({});

    await feed(
      result.current.onFrame,
      Array.from({ length: 8 }, (_unused, index) => ({
        luma: dark,
        at: index * 250,
      })),
    );
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(result.current.failure).toBe("unreadable");
  });

  it("lascia vincere il codice a barre e abbandona quello che c'è in volo", async () => {
    let release: (value: Response) => void = () => undefined;
    const held = new Promise<Response>((resolve) => {
      release = resolve;
    });

    const { result, calls } = mount({ route: () => undefined });
    const heldCalls = installFetch(() => held as unknown as Response);
    calls.length = 0;

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(refinements(heldCalls)).toHaveLength(1);
    });

    act(() => {
      result.current.abandon();
    });

    release(json(REFINEMENT));
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.preview).toBeNull();
    expect(result.current.suggestion).toBeNull();
  });

  it("interrompe il conto quando il codice a barre arriva", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result } = mount({ read });

    await feed(result.current.onFrame, steadyFrames());
    act(() => {
      result.current.abandon();
    });
    await countdownToZero();

    expect(read).not.toHaveBeenCalled();
    expect(result.current.phase).toBe("idle");
  });

  it("non legge niente dove l'installazione non sa raffinare", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result, calls } = mount({ read, enabled: false });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    // Non «leggi e mostra il testo grezzo»: una lettura che nessuno può
    // mettere in ordine è rumore nostro, e il codice a barre basta a sé.
    expect(read).not.toHaveBeenCalled();
    expect(refinements(calls)).toHaveLength(0);
    // E la fotocamera non si chiude mai, perché nessun conto è partito.
    expect(result.current.isCameraWanted).toBe(true);
    expect(result.current.phase).toBe("idle");
  });

  it("non propone niente quando il server non se l'è sentita", async () => {
    const { result } = mount({
      route: () =>
        json({
          text: "Purina One Adult Chicken",
          brand: null,
          name: null,
          confidence: 0.4,
        }),
    });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.preview).toBe("Purina One Adult Chicken");
    });
    expect(result.current.suggestion).toBeNull();
    expect(result.current.phase).toBe("done");
  });

  it("quando il raffinamento rifiuta lo dice, senza inventare la causa", async () => {
    const { result } = mount({ route: () => problem(503, "ai_unavailable") });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(result.current.failure).toBe("service");
  });

  it("riparte da capo, fotocamera compresa, quando glielo si chiede", async () => {
    const { result } = mount({ read: async () => null });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();
    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });

    act(() => {
      result.current.reset();
    });

    expect(result.current.phase).toBe("idle");
    expect(result.current.isCameraWanted).toBe(true);
    expect(result.current.failure).toBeNull();
  });
});

/**
 * L'identità di `onFrame`, che è una fotocamera che resta aperta.
 *
 * `BarcodeScanner` elenca la sua callback fra le dipendenze di un effetto, e
 * un'identità nuova smonta la fotocamera e ne apre un'altra. `enabled` arriva
 * da `GET /api/capabilities`, cioè **dopo** il montaggio.
 */
describe("la callback dei fotogrammi", () => {
  it("non cambia identità quando arrivano le capacità dell'installazione", () => {
    installFetch(() => json(REFINEMENT));
    const recognize = async () => says(RAW);
    const prepare = async () => "ready" as const;

    const rendered = renderHookWithStore(
      (props: { readonly enabled: boolean }) =>
        useOcrScan({ enabled: props.enabled, recognize, prepare }),
      { initialProps: { enabled: false } },
    );

    const before = rendered.result.current.onFrame;
    rendered.rerender({ enabled: true });

    expect(rendered.result.current.onFrame).toBe(before);
  });
});

describe("quello che il mirino dice", () => {
  it("invita a ruotare durante l'avvio, senza confermare", async () => {
    // Il fotogramma è buono ma non entra nella raccolta — il secondo di avvio
    // si butta apposta — e «così» sopra un fotogramma buttato sarebbe una
    // bugia. L'invito sì, che è la cosa da fare appena parte il conto.
    const { result } = mount({});

    await feed(result.current.onFrame, [{ luma: printed(), at: 0 }]);

    expect(result.current.phase).toBe("arming");
    expect(result.current.status).toBe("rotate");
  });

  it("dice che è troppo buio invece di non dire niente", async () => {
    const { result } = mount({});

    await feed(result.current.onFrame, [{ luma: dark, at: 0 }]);

    expect(result.current.status).toBe("too_dark");
  });

  it("conferma la rotazione mentre il giro entra nella raccolta", async () => {
    // Il mosso non è più una colpa: è il gesto. La riga positiva è la
    // conferma che i fotogrammi che passano stanno entrando, non un invito a
    // fermarsi come era «resta fermo».
    const { result } = mount({});

    await feed(result.current.onFrame, steadyFrames());

    expect(result.current.status).toBe("turning");
  });

  it("tace sul mirino appena la fotocamera si chiude", async () => {
    const { result } = mount({});

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).not.toBe("collecting");
    });
    expect(result.current.status).toBe("idle");
  });
});

describe("niente resta appeso", () => {
  it("il motore che non arriva diventa un esito, non un'attesa", async () => {
    const { result } = mount({ prepare: async () => new Promise(() => null) });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PREPARE_DEADLINE_MS);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(result.current.failure).toBe("reader_unavailable");
  });

  it("dice che ci sta mettendo tanto, e lo dice nel pannello", async () => {
    // Non nel mirino: a quel punto la fotocamera è chiusa e un mirino non c'è.
    const { result } = mount({ prepare: async () => new Promise(() => null) });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PREPARE_SLOW_MS + 100);
    });

    expect(result.current.phase).toBe("recognising");
    expect(result.current.searchingStep).toBe("preparing_slowly");
  });

  it("la lettura che non finisce scade, e la scansione finisce lo stesso", async () => {
    const { result } = mount({ read: async () => new Promise(() => null) });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(READ_DEADLINE_MS * READINGS_PER_SCAN);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(result.current.timings.expiredReads).toBeGreaterThanOrEqual(1);
  });

  it("chi aspetta può rinunciare, e non è un guasto", async () => {
    const { result } = mount({ read: async () => new Promise(() => null) });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();
    await waitFor(() => {
      expect(result.current.phase).toBe("recognising");
    });

    act(() => {
      result.current.giveUp();
    });

    expect(result.current.phase).toBe("failed");
    expect(result.current.failure).toBe("cancelled");
  });

  it("dice a che punto è, perché «ricerca in corso» non deve sembrare ferma", async () => {
    let released = 0;
    const gates: (() => void)[] = [];
    const { result } = mount({
      read: async () =>
        new Promise<Reading>((resolve) => {
          gates.push(() => {
            released += 1;
            resolve(says(RAW));
          });
        }),
    });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("recognising");
    });
    expect(result.current.readingsPlanned).toBeGreaterThan(1);
    expect(result.current.readingsDone).toBe(0);

    await act(async () => {
      gates.at(0)?.();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(result.current.readingsDone).toBe(1);
    });
    expect(released).toBe(1);
  });
});

/**
 * Le durate: i numeri che a due diagnosi sbagliate mancavano.
 */
describe("le durate che ha misurato", () => {
  it("misura l'arrivo del motore e ogni lettura", async () => {
    const prepare = async () => {
      vi.setSystemTime(Date.now() + 800);

      return "ready" as const;
    };
    const read = async () => {
      vi.setSystemTime(Date.now() + 1_500);

      return says(RAW);
    };
    const { result, calls } = mount({ prepare, read });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
    expect(result.current.timings.prepareMs).toBeGreaterThanOrEqual(800);
    expect(result.current.timings.reads).toBeGreaterThanOrEqual(1);
    expect(result.current.timings.lastReadMs).toBeGreaterThanOrEqual(1_500);
    expect(result.current.timings.longestReadMs).toBeGreaterThanOrEqual(1_500);
    expect(result.current.timings.expiredReads).toBe(0);
  });
});

/**
 * Il secondo prima del conto, chiesto dall'utente.
 *
 * «Mostriamo al centro "L'analisi partirà a breve..." e dopo circa 1 secondo
 * avviamo il timer con "Scansione in corso"». Serve a dare il tempo di
 * inquadrare prima che i secondi comincino a contare: prima, il conto partiva
 * nell'istante in cui la fotocamera consegnava il primo fotogramma, cioè
 * mentre la scatola si stava ancora alzando.
 */
describe("la fase di avvio", () => {
  it("non raccoglie i fotogrammi del suo secondo", async () => {
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    // Due fotogrammi fermi e nitidissimi, tutti dentro l'avvio.
    await feed(result.current.onFrame, [
      { luma: steady, at: 0, uri: "data:arming-1", focus: 99 },
      { luma: steady, at: 250, uri: "data:arming-2", focus: 99 },
    ]);
    expect(result.current.collected).toBe(0);

    // E uno dopo, che invece entra.
    await feed(result.current.onFrame, [
      { luma: steady, at: ARM_WINDOW_MS + 250, uri: "data:kept", focus: 10 },
    ]);
    await countdownToZero();

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => call[0]);
    expect(asked).toContain("data:kept");
    expect(asked).not.toContain("data:arming-1");
  });

  it("tiene la fotocamera aperta mentre dura", async () => {
    const { result } = mount({});

    await feed(result.current.onFrame, [{ luma: printed(), at: 0 }]);

    expect(result.current.phase).toBe("arming");
    expect(result.current.isCameraWanted).toBe(true);
  });

  it("lascia vincere il codice a barre anche qui", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result } = mount({ read });

    await feed(result.current.onFrame, [{ luma: printed(), at: 0 }]);
    act(() => {
      result.current.abandon();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ARM_WINDOW_MS + COLLECT_WINDOW_MS);
    });

    expect(result.current.phase).toBe("idle");
    expect(read).not.toHaveBeenCalled();
  });
});

/**
 * Il pannello di diagnostica: l'unica cosa che impedisce una quarta ipotesi.
 *
 * Non misura per noi: misura per chi ha il telefono in mano, che manda uno
 * screenshot. Quindi i numeri devono bastare da soli a dire dove muore il giro.
 */
const GEOMETRY: ScanGeometry = {
  videoWidth: 1920,
  videoHeight: 1080,
  elementWidth: 390,
  elementHeight: 620,
  remPx: 16,
  cropX: 480,
  cropY: 360,
  cropWidth: 960,
  cropHeight: 360,
  canvasWidth: 1600,
  canvasHeight: 600,
};

describe("la diagnostica", () => {
  it("non raccoglie niente finché nessuno ha aperto il pannello", async () => {
    const { result } = mount({ diagnostics: false });

    await feed(
      result.current.onFrame,
      steadyFrames().map((frame) => ({ ...frame, geometry: GEOMETRY })),
    );
    await countdownToZero();

    expect(result.current.diagnostics.on).toBe(false);
    expect(result.current.diagnostics.framesSeen).toBe(0);
    expect(result.current.diagnostics.geometry).toBeNull();
  });

  it("conta i fotogrammi visti, quelli tenuti e quelli scartati per motivo", async () => {
    const { result } = mount({ diagnostics: true });
    const steady = printed();
    const wall: readonly number[] = Array.from({ length: 64 }, () => 200);

    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      { luma: dark, at: ARM_WINDOW_MS + 250 },
      { luma: dark, at: ARM_WINDOW_MS + 450 },
      { luma: wall, at: ARM_WINDOW_MS + 650 },
      { luma: steady, at: ARM_WINDOW_MS + 850 },
      { luma: steady, at: ARM_WINDOW_MS + 1_050 },
    ]);

    await waitFor(() => {
      expect(result.current.diagnostics.framesSeen).toBe(6);
    });
    const { rejected, framesKept } = result.current.diagnostics;
    // Il «moving» non esiste più: con lo sweep il fotogramma mosso è il
    // fotogramma giusto, e i motivi di scarto sono solo luce e vuoto.
    expect(rejected.too_dark).toBe(2);
    expect(rejected.no_contrast).toBe(1);
    expect(framesKept).toBe(2);
  });

  it("conta anche i fotogrammi buoni rimasti fuori dal bucket", async () => {
    // Onestà del pannello: `framesSeen − framesKept` dev'essere spiegato tutto.
    // Un fotogramma buono che perde la classifica del suo bucket non è scartato
    // dal cancello — è scartato dalla selezione — e se il pannello non lo dice
    // la quarta diagnosi ricomincia proprio da lì.
    const { result } = mount({ diagnostics: true });
    const steady = printed();

    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      { luma: steady, at: ARM_WINDOW_MS + 250, focus: 10 },
      { luma: steady, at: ARM_WINDOW_MS + 450, focus: 20 },
      { luma: steady, at: ARM_WINDOW_MS + 650, focus: 30 },
      { luma: steady, at: ARM_WINDOW_MS + 850, focus: 40 },
      { luma: steady, at: ARM_WINDOW_MS + 1_050, focus: 50 },
    ]);

    await waitFor(() => {
      expect(result.current.diagnostics.outOfBucket).toBe(2);
    });
    expect(result.current.diagnostics.framesKept).toBe(3);
  });

  it("porta la geometria vera, che è la cosa che da qui non si può dedurre", async () => {
    const { result } = mount({ diagnostics: true });

    await feed(
      result.current.onFrame,
      steadyFrames().map((frame) => ({ ...frame, geometry: GEOMETRY })),
    );

    await waitFor(() => {
      expect(result.current.diagnostics.geometry).toEqual(GEOMETRY);
    });
  });

  it("porta ogni lettura con i millisecondi, i caratteri e il testo grezzo", async () => {
    const read = async () => {
      vi.setSystemTime(Date.now() + 300);

      return says(RAW);
    };
    const { result } = mount({ read, diagnostics: true });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("done");
    });
    const { readings, mergedText, verdict } = result.current.diagnostics;
    expect(readings.length).toBeGreaterThanOrEqual(1);
    expect(readings[0]?.text).toBe(RAW);
    expect(readings[0]?.characters).toBe(RAW.length);
    expect(readings[0]?.expired).toBe(false);
    expect(readings[0]?.ms).toBeGreaterThanOrEqual(300);
    expect(mergedText).toContain("CHICKEN");
    expect(verdict).toEqual({ worth: true });
  });

  it("dice quale regola ha bocciato la lettura, invece di «non leggibile»", async () => {
    // Due parole, nove lettere: il muro è il peso, non il numero di parole, e
    // da fuori i due casi si vedevano identici.
    const { result, calls } = mount({
      read: async () => says("ab cde"),
      diagnostics: true,
    });

    await feed(result.current.onFrame, steadyFrames());
    await countdownToZero();

    await waitFor(() => {
      expect(result.current.phase).toBe("failed");
    });
    expect(refinements(calls)).toHaveLength(0);
    expect(result.current.diagnostics.verdict).toEqual({
      worth: false,
      reason: "too_light",
    });
    expect(result.current.diagnostics.mergedText).toBe("ab cde");
  });
});
