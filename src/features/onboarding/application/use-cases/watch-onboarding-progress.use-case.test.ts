import { describe, expect, it, vi } from "vitest";
import type { ProgressReadResult } from "../dto/onboarding-progress";
import type { OnboardingProgressSource } from "../ports/onboarding-progress-source";
import {
  type WatchEvent,
  WatchOnboardingProgressUseCase,
} from "./watch-onboarding-progress.use-case";

const OPTIONS = { intervalMs: 1000, maxMs: 10_000 } as const;

const capture = (
  verificationStatus: "pending" | "temporary-error" = "pending",
): Extract<ProgressReadResult, { kind: "progress" }> => ({
  kind: "progress",
  progress: { nextStep: "capture", verificationStatus },
});

const done: ProgressReadResult = {
  kind: "progress",
  progress: { nextStep: "additional-data", verificationStatus: "approved" },
};

// Fuente con respuestas en orden; el reloj avanza 1 s por cada espera.
function setup(responses: Array<ProgressReadResult | Error>) {
  let clock = 0;
  const read = vi.fn<OnboardingProgressSource["read"]>(async () => {
    const next = responses.shift();

    if (next === undefined) throw new Error("sin más respuestas");
    if (next instanceof Error) throw next;

    return next;
  });
  const wait = vi.fn(async (ms: number) => {
    clock += ms;
  });
  const events: WatchEvent[] = [];
  const controller = new AbortController();
  const useCase = new WatchOnboardingProgressUseCase(
    { read },
    wait,
    () => clock,
  );

  return {
    read,
    wait,
    events,
    controller,
    run: () =>
      useCase.execute(
        OPTIONS,
        (event) => events.push(event),
        controller.signal,
      ),
  };
}

describe("WatchOnboardingProgressUseCase", () => {
  it("avisa el avance mientras sigue en captura y termina al salir de ella", async () => {
    const { events, read, run } = setup([
      capture(),
      capture("temporary-error"),
      done,
    ]);

    await run();

    expect(events).toEqual([
      { kind: "progress", progress: capture().progress },
      {
        kind: "progress",
        progress: {
          nextStep: "capture",
          verificationStatus: "temporary-error",
        },
      },
      { kind: "left-capture" },
    ]);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it("espera el intervalo entre consultas y no espera tras terminar", async () => {
    const { wait, run } = setup([capture(), done]);

    await run();

    expect(wait).toHaveBeenCalledTimes(1);
    expect(wait.mock.calls[0]?.[0]).toBe(OPTIONS.intervalMs);
  });

  it("termina con gone si la liga ya no sirve", async () => {
    const { events, run } = setup([capture(), { kind: "gone" }]);

    await run();

    expect(events.at(-1)).toEqual({ kind: "gone" });
  });

  it("avisa connection-lost y sigue intentando", async () => {
    const { events, run } = setup([{ kind: "unavailable" }, capture(), done]);

    await run();

    expect(events.map((event) => event.kind)).toEqual([
      "connection-lost",
      "progress",
      "left-capture",
    ]);
  });

  it("trata una excepción de la fuente como pérdida de conexión", async () => {
    const { events, run } = setup([new Error("red caída"), done]);

    await run();

    expect(events.map((event) => event.kind)).toEqual([
      "connection-lost",
      "left-capture",
    ]);
  });

  it("se detiene con timed-out al agotar el tiempo máximo", async () => {
    const { events, read, run } = setup(Array(50).fill(capture()));

    await run();

    expect(events.at(-1)).toEqual({ kind: "timed-out" });
    expect(read).toHaveBeenCalledTimes(OPTIONS.maxMs / OPTIONS.intervalMs);
  });

  it("no emite nada si se cancela antes de empezar", async () => {
    const { controller, events, read, run } = setup([capture()]);

    controller.abort();
    await run();

    expect(events).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });

  it("no emite el resultado de una consulta que terminó después de cancelar", async () => {
    const { controller, events, read, run } = setup([done]);

    read.mockImplementationOnce(async () => {
      controller.abort();

      return done;
    });
    await run();

    expect(events).toEqual([]);
  });
});
