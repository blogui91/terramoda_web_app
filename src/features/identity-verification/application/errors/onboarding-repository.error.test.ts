import { describe, expect, it } from "vitest";
import { OnboardingRepositoryError } from "./onboarding-repository.error";

describe("OnboardingRepositoryError", () => {
  it.each([
    ["mensaje de error", undefined, "mensaje de error", undefined],
    [
      "otro error",
      { cause: new Error("causa") },
      "otro error",
      new Error("causa"),
    ],
  ])("debe crear una instancia con el mensaje y la causa proporcionados", (msg, options, expectedMessage, expectedCause) => {
    const error = new OnboardingRepositoryError(msg, options);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(OnboardingRepositoryError);
    expect(error.message).toBe(expectedMessage);
    expect(error.name).toBe("OnboardingRepositoryError");
    if (expectedCause !== undefined) {
      expect(error.cause).toStrictEqual(expectedCause);
    } else {
      expect(error.cause).toBeUndefined();
    }
  });

  it("debe mantener el nombre de la clase al crear la instancia", () => {
    const error = new OnboardingRepositoryError("error");
    expect(error.name).toBe("OnboardingRepositoryError");
  });

  it("debe aceptar un mensaje vacío sin lanzar", () => {
    const error = new OnboardingRepositoryError("");
    expect(error.message).toBe("");
    expect(error.name).toBe("OnboardingRepositoryError");
  });
});
