import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressReadResult } from "../../application/dto/onboarding-progress";
import { BffOnboardingProgressSource } from "./bff-onboarding-progress.source";

describe("BffOnboardingProgressSource", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const controller = new AbortController();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("devuelve el avance cuando la respuesta es 200 y el cuerpo es válido", async () => {
    const body = {
      nextStep: "additional-data",
      verificationStatus: "approved",
    };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    );

    const source = new BffOnboardingProgressSource();
    const result = await source.read(controller.signal);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/onboarding/state");
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("same-origin");
    expect(init?.signal).toBe(controller.signal);

    const expected: ProgressReadResult = {
      kind: "progress",
      progress: { nextStep: "additional-data", verificationStatus: "approved" },
    };
    expect(result).toEqual(expected);
  });

  it("devuelve unavailable cuando la respuesta es 200 pero el cuerpo es inválido", async () => {
    const body = { invalid: "data" };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    );

    const source = new BffOnboardingProgressSource();
    const result = await source.read(controller.signal);

    const expected: ProgressReadResult = { kind: "unavailable" };
    expect(result).toEqual(expected);
  });
  it("devuelve unavailable cuando la respuesta es 404 pero el cuerpo no contiene el error esperado", async () => {
    const body = { error: "other-error" };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 404 }),
    );

    const source = new BffOnboardingProgressSource();
    const result = await source.read(controller.signal);

    const expected: ProgressReadResult = { kind: "unavailable" };
    expect(result).toEqual(expected);
  });

  it("devuelve unavailable cuando la respuesta tiene un código distinto a 200 y 404", async () => {
    const body = { error: "server-error" };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 500 }),
    );

    const source = new BffOnboardingProgressSource();
    const result = await source.read(controller.signal);

    const expected: ProgressReadResult = { kind: "unavailable" };
    expect(result).toEqual(expected);
  });
});
