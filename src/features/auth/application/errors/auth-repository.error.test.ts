import { describe, expect, it } from "vitest";
import { AuthRepositoryError } from "./auth-repository.error";

describe("AuthRepositoryError", () => {
  it.each([
    ["mensaje de error", undefined, "mensaje de error", undefined],
    [
      "otro error",
      { cause: new Error("causa") },
      "otro error",
      new Error("causa"),
    ],
  ])("crea una instancia con el mensaje y la causa esperados", (msg, options, expectedMsg, expectedCause) => {
    const error = new AuthRepositoryError(msg, options);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AuthRepositoryError);
    expect(error.message).toBe(expectedMsg);
    expect(error.name).toBe("AuthRepositoryError");
    if (expectedCause) {
      expect(error.cause).toStrictEqual(expectedCause);
    } else {
      expect(error.cause).toBeUndefined();
    }
  });

  it("mantiene la causa cuando se pasa como undefined", () => {
    const error = new AuthRepositoryError("error", { cause: undefined });
    expect(error.cause).toBeUndefined();
  });

  it("no lanza excepción cuando se omite el parámetro options", () => {
    expect(() => new AuthRepositoryError("solo mensaje")).not.toThrow();
  });
});
