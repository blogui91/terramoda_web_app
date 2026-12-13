import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { aSession } from "../../test-support/fakes";

class RedirectSignal extends Error {
  constructor(readonly location: string) {
    super(`REDIRECT:${location}`);
  }
}

const composition = vi.hoisted(() => ({
  createReadOnboardingStateUseCase: vi.fn(),
}));

vi.mock("../../composition.server", () => composition);
vi.mock("next/navigation", () => ({
  redirect: (location: string): never => {
    throw new RedirectSignal(location);
  },
}));

import {
  requireOnboardingStep,
  resolveOnboardingDestination,
} from "./require-onboarding-step";

function state(outcome: unknown) {
  composition.createReadOnboardingStateUseCase.mockReturnValue({
    execute: vi.fn().mockResolvedValue(outcome),
  });
}

function stateFailing(error: unknown) {
  composition.createReadOnboardingStateUseCase.mockReturnValue({
    execute: vi.fn().mockRejectedValue(error),
  });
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
  composition.createReadOnboardingStateUseCase.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resolveOnboardingDestination", () => {
  it("devuelve la pantalla que corresponde al paso de Core", async () => {
    state({
      kind: "valid",
      session: aSession({ nextStep: "additional-data" }),
    });

    await expect(resolveOnboardingDestination()).resolves.toBe(
      "/onboarding/data",
    );
  });

  it("sin cookie devuelve la pantalla de liga inválida", async () => {
    state({ kind: "no-link" });

    await expect(resolveOnboardingDestination()).resolves.toBe(
      "/onboarding/invalid-link",
    );
  });

  it("devuelve servicio no disponible cuando Core falla", async () => {
    stateFailing(new OnboardingRepositoryError("caído"));

    await expect(resolveOnboardingDestination()).resolves.toBe(
      "/onboarding/unavailable",
    );
  });

  it("no se traga los errores que no son del servicio", async () => {
    stateFailing(new TypeError("bug"));

    await expect(resolveOnboardingDestination()).rejects.toThrow("bug");
  });
});

describe("requireOnboardingStep", () => {
  it("devuelve la sesión cuando el empleado está en el paso correcto", async () => {
    const session = aSession({ nextStep: "capture" });
    state({ kind: "valid", session });

    await expect(requireOnboardingStep("capture")).resolves.toBe(session);
  });

  it.each([
    ["capture", "additional-data", "/onboarding/capture"],
    ["additional-data", "capture", "/onboarding/data"],
    ["login", "capture", "/login?notice=onboarding-completed"],
  ] as const)("quien está en el paso %s y pide %s es redirigido a %s", async (actual, requested, path) => {
    state({ kind: "valid", session: aSession({ nextStep: actual }) });

    await expect(redirectOf(requireOnboardingStep(requested))).resolves.toBe(
      path,
    );
  });

  it.each([
    [{ kind: "no-link" }, "/onboarding/invalid-link"],
    [{ kind: "not-found" }, "/onboarding/invalid-link"],
    [{ kind: "expired" }, "/onboarding/expired-link"],
  ])("redirige %j a %s", async (outcome, path) => {
    state(outcome);

    await expect(
      redirectOf(requireOnboardingStep("additional-data")),
    ).resolves.toBe(path);
  });

  it("redirige a servicio no disponible cuando Core falla", async () => {
    stateFailing(new OnboardingRepositoryError("caído"));

    await expect(redirectOf(requireOnboardingStep("capture"))).resolves.toBe(
      "/onboarding/unavailable",
    );
  });

  it("no se traga los errores que no son del servicio", async () => {
    stateFailing(new TypeError("bug"));

    await expect(requireOnboardingStep("capture")).rejects.toThrow("bug");
  });
});
