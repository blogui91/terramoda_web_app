import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { aSession } from "../../test-support/fakes";

const composition = vi.hoisted(() => ({
  createGetHandoffLinkUseCase: vi.fn(),
  createReadOnboardingStateUseCase: vi.fn(),
}));

vi.mock("../../composition.server", () => composition);

import { handoffLinkHandler } from "./handoff-link.handler";
import { onboardingStateHandler } from "./onboarding-state.handler";

const SAME_ORIGIN = { "sec-fetch-site": "same-origin" };

function get(path: string, headers: Record<string, string> = SAME_ORIGIN) {
  return new Request(`http://localhost:3000/api/onboarding/${path}`, {
    method: "GET",
    headers,
  });
}

function useCase(factory: ReturnType<typeof vi.fn>, outcome: unknown) {
  const execute = vi.fn().mockResolvedValue(outcome);

  factory.mockReturnValue({ execute });

  return execute;
}

beforeEach(() => {
  for (const mock of Object.values(composition)) mock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handoffLinkHandler", () => {
  it("entrega la liga sin caché", async () => {
    useCase(composition.createGetHandoffLinkUseCase, {
      kind: "ready",
      url: "https://app.terramoda.co/onboarding/tok",
    });

    const response = await handoffLinkHandler(get("handoff"));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      url: "https://app.terramoda.co/onboarding/tok",
    });
  });

  it("responde 401 si no hay cookie de liga", async () => {
    useCase(composition.createGetHandoffLinkUseCase, { kind: "no-link" });

    const response = await handoffLinkHandler(get("handoff"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "no-link" });
  });

  it.each([
    ["otro sitio", { "sec-fetch-site": "cross-site" }],
    ["sin encabezados de origen", {}],
    [
      "Origin ajeno",
      { origin: "https://evil.example", host: "localhost:3000" },
    ],
  ])("rechaza con 403 una petición de %s sin ejecutar nada", async (_n, headers) => {
    const response = await handoffLinkHandler(get("handoff", headers));

    expect(response.status).toBe(403);
    expect(composition.createGetHandoffLinkUseCase).not.toHaveBeenCalled();
  });
});

describe("onboardingStateHandler", () => {
  it("devuelve solo el paso y el estado de verificación", async () => {
    useCase(composition.createReadOnboardingStateUseCase, {
      kind: "valid",
      session: aSession({
        nextStep: "additional-data",
        verificationStatus: "approved",
      }),
    });

    const response = await onboardingStateHandler(get("state"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({
      nextStep: "additional-data",
      verificationStatus: "approved",
    });
    expect(JSON.stringify(body)).not.toContain("María");
  });

  it.each([
    [{ kind: "no-link" }, 401, "no-link"],
    [{ kind: "not-found" }, 404, "not-found"],
    [{ kind: "expired" }, 410, "expired"],
  ])("traduce %j a %i", async (outcome, status, error) => {
    useCase(composition.createReadOnboardingStateUseCase, outcome);

    const response = await onboardingStateHandler(get("state"));

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error });
  });

  it("responde 502 con mensaje fijo si Core falla", async () => {
    composition.createReadOnboardingStateUseCase.mockReturnValue({
      execute: vi
        .fn()
        .mockRejectedValue(new OnboardingRepositoryError("secreto interno")),
    });

    const response = await onboardingStateHandler(get("state"));

    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({ error: "unavailable" });
    expect(JSON.stringify(body)).not.toContain("secreto");
  });

  it("rechaza con 403 una petición de otro sitio sin ejecutar nada", async () => {
    const response = await onboardingStateHandler(
      get("state", { "sec-fetch-site": "cross-site" }),
    );

    expect(response.status).toBe(403);
    expect(composition.createReadOnboardingStateUseCase).not.toHaveBeenCalled();
  });
});
