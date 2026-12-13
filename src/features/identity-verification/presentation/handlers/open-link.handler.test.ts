import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { aSession } from "../../test-support/fakes";

const composition = vi.hoisted(() => ({ createOpenLinkUseCase: vi.fn() }));

vi.mock("../../composition.server", () => composition);

import { openLinkHandler } from "./open-link.handler";

const REQUEST = new Request("http://localhost:3000/onboarding/demo-valid-001");

function useCase(outcome: unknown) {
  const execute = vi.fn().mockResolvedValue(outcome);

  composition.createOpenLinkUseCase.mockReturnValue({ execute });

  return execute;
}

function locationOf(response: Response): string {
  return new URL(response.headers.get("location") ?? "").pathname;
}

beforeEach(() => {
  composition.createOpenLinkUseCase.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("openLinkHandler", () => {
  it.each([
    ["capture", "/onboarding/capture"],
    ["additional-data", "/onboarding/data"],
  ] as const)("redirige al paso %s a una URL fija, sin el token", async (nextStep, path) => {
    const execute = useCase({ kind: "valid", session: aSession({ nextStep }) });

    const response = await openLinkHandler(REQUEST, "demo-valid-001");

    expect(response.status).toBe(307);
    expect(locationOf(response)).toBe(path);
    expect(response.headers.get("location")).not.toContain("demo-valid-001");
    expect(execute).toHaveBeenCalledWith("demo-valid-001");
  });

  it("redirige al login con el aviso cuando el paso es login", async () => {
    useCase({ kind: "valid", session: aSession({ nextStep: "login" }) });

    const response = await openLinkHandler(REQUEST, "demo-valid-001");
    const location = new URL(response.headers.get("location") ?? "");

    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("notice")).toBe("onboarding-completed");
  });

  it.each([
    [{ kind: "not-found" }, "/onboarding/invalid-link"],
    [{ kind: "expired" }, "/onboarding/expired-link"],
  ])("redirige %j a %s", async (outcome, path) => {
    useCase(outcome);

    const response = await openLinkHandler(REQUEST, "x");

    expect(locationOf(response)).toBe(path);
  });

  it("nunca deja la respuesta en caché", async () => {
    useCase({ kind: "expired" });

    const response = await openLinkHandler(REQUEST, "x");

    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("redirige a la pantalla de servicio no disponible cuando Core falla, y no registra el token", async () => {
    composition.createOpenLinkUseCase.mockReturnValue({
      execute: vi
        .fn()
        .mockRejectedValue(new OnboardingRepositoryError("caído")),
    });

    const response = await openLinkHandler(REQUEST, "liga-secreta");

    expect(locationOf(response)).toBe("/onboarding/unavailable");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      "liga-secreta",
    );
  });

  it("no se traga los errores que no son del servicio", async () => {
    composition.createOpenLinkUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new TypeError("bug")),
    });

    await expect(openLinkHandler(REQUEST, "x")).rejects.toThrow("bug");
  });
});
