import type { OnboardingProgress } from "../dto/onboarding-progress";
import type { OnboardingProgressSource } from "../ports/onboarding-progress-source";

export type WatchEvent =
  // Sigue en la captura: se avisa el estado (p. ej. "error temporal" del teléfono).
  | { readonly kind: "progress"; readonly progress: OnboardingProgress }
  // Terminó la captura (en otro dispositivo): hay que ir al paso siguiente.
  | { readonly kind: "left-capture" }
  | { readonly kind: "gone" }
  | { readonly kind: "connection-lost" }
  | { readonly kind: "timed-out" };

export interface WatchOptions {
  readonly intervalMs: number;
  // Tope de espera: no consultamos al servicio para siempre.
  readonly maxMs: number;
}

type Wait = (ms: number, signal: AbortSignal) => Promise<void>;

// Espera que se pueda cancelar: al abortar termina de inmediato.
const abortableWait: Wait = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(done, ms);

    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }

    signal.addEventListener("abort", done, { once: true });
  });

// Pantalla de escritorio: mientras el empleado hace la captura en su teléfono,
// consulta su avance cada tanto hasta que salga del paso "capture", la liga deje
// de servir, se agote el tiempo o se cancele.
export class WatchOnboardingProgressUseCase {
  constructor(
    private readonly source: OnboardingProgressSource,
    private readonly wait: Wait = abortableWait,
    private readonly now: () => number = Date.now,
  ) {}

  async execute(
    options: WatchOptions,
    onEvent: (event: WatchEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const startedAt = this.now();

    while (!signal.aborted) {
      if (this.now() - startedAt >= options.maxMs) {
        onEvent({ kind: "timed-out" });

        return;
      }

      const result = await this.source
        .read(signal)
        .catch(() => ({ kind: "unavailable" }) as const);

      if (signal.aborted) return;

      if (result.kind === "gone") {
        onEvent({ kind: "gone" });

        return;
      }

      if (result.kind === "unavailable") {
        onEvent({ kind: "connection-lost" });
      } else if (result.progress.nextStep === "capture") {
        onEvent({ kind: "progress", progress: result.progress });
      } else {
        onEvent({ kind: "left-capture" });

        return;
      }

      await this.wait(options.intervalMs, signal);
    }
  }
}
