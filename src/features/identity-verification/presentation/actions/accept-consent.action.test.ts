import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";

class RedirectSignal extends Error {
  constructor(readonly location: string) {
    super(`REDIRECT:${location}`);
  }
}

const composition = vi.hoisted(() => ({
  createAcceptConsentUseCase: vi.fn(),
}));

vi.mock("../../composition.server", () => composition);
vi.mock("next/navigation", () => ({
  redirect: (location: string): never => {
    throw new RedirectSignal(location);
  },
}));

import { acceptConsentAction } from "./accept-consent.action";

function form(accepted: boolean): FormData {
  const data = new FormData();

  if (accepted) data.set("accepted", "on");

  return data;
}

function outcome(value: unknown) {
  const execute = vi.fn().mockResolvedValue(value);

  composition.createAcceptConsentUseCase.mockReturnValue({ execute });

  return execute;
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => {
      throw new Error("Se esperaba una redirección");
    },
    (e: unknown) => e,
  );

  if (!(error instanceof RedirectSignal)) throw error;

  return error.location;
}

beforeEach(() => {
  composition.createAcceptConsentUseCase.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("acceptConsentAction", () => {
  it("exige la casilla marcada y no llama a Core sin ella", async () => {
    await expect(acceptConsentAction(null, form(false))).resolves.toEqual({
      kind: "not-accepted",
    });
    expect(composition.createAcceptConsentUseCase).not.toHaveBeenCalled();
  });

  it.each([
    { kind: "accepted" },
    { kind: "conflict" },
  ])("con %j manda a /onboarding, que decide el paso que sigue", async (value) => {
    outcome(value);

    await expect(
      redirectOf(acceptConsentAction(null, form(true))),
    ).resolves.toBe("/onboarding");
  });

  it.each([
    [{ kind: "no-link" }, "/onboarding/invalid-link"],
    [{ kind: "not-found" }, "/onboarding/invalid-link"],
    [{ kind: "expired" }, "/onboarding/expired-link"],
  ])("con %j redirige a %s", async (value, location) => {
    outcome(value);

    await expect(
      redirectOf(acceptConsentAction(null, form(true))),
    ).resolves.toBe(location);
  });

  it("devuelve unavailable cuando Core falla, sin redirigir", async () => {
    composition.createAcceptConsentUseCase.mockReturnValue({
      execute: vi
        .fn()
        .mockRejectedValue(new OnboardingRepositoryError("caído")),
    });

    await expect(acceptConsentAction(null, form(true))).resolves.toEqual({
      kind: "unavailable",
    });
  });

  it("no oculta los errores que no son de la pasarela", async () => {
    composition.createAcceptConsentUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new TypeError("bug")),
    });

    await expect(acceptConsentAction(null, form(true))).rejects.toThrow("bug");
  });
});
