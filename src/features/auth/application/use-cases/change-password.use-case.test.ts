import { describe, expect, it } from "vitest";
import {
  createGatewayMock,
  InMemorySessionStore,
} from "../../test-support/fakes";
import { AuthGatewayError } from "../errors/auth-gateway-error";
import { ChangePasswordUseCase } from "./change-password.use-case";

function setup(options: { token?: string | null } = {}) {
  const gateway = createGatewayMock();
  const sessions = new InMemorySessionStore();

  sessions.passwordChangeToken =
    options.token === undefined ? "restricted-access-1" : options.token;

  return {
    gateway,
    sessions,
    useCase: new ChangePasswordUseCase(gateway, sessions),
  };
}

describe("ChangePasswordUseCase", () => {
  it("responde no-session sin llamar al gateway si no hay sesión restringida", async () => {
    const { gateway, useCase } = setup({ token: null });

    const outcome = await useCase.execute("actual", "nueva");

    expect(outcome).toEqual({ kind: "no-session" });
    expect(gateway.changePassword).not.toHaveBeenCalled();
  });

  it("autentica con el token de la sesión restringida", async () => {
    const { gateway, useCase } = setup();
    gateway.changePassword.mockResolvedValue({ kind: "changed" });

    await useCase.execute("actual", "nueva");

    expect(gateway.changePassword).toHaveBeenCalledWith(
      "restricted-access-1",
      "actual",
      "nueva",
    );
  });

  it("borra todas las cookies de sesión después de un cambio exitoso", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.changePassword.mockResolvedValue({ kind: "changed" });

    const outcome = await useCase.execute("actual", "nueva");

    expect(outcome).toEqual({ kind: "changed" });
    expect(sessions.operations).toEqual(["clear"]);
    expect(sessions.passwordChangeToken).toBeNull();
  });

  it.each([
    { kind: "wrong-current-password" },
    { kind: "password-rejected" },
    { kind: "rate-limited", retryAfterSeconds: 9 },
  ] as const)("conserva la sesión restringida cuando el resultado es $kind", async (result) => {
    const { gateway, sessions, useCase } = setup();
    gateway.changePassword.mockResolvedValue(result);

    const outcome = await useCase.execute("actual", "nueva");

    expect(outcome).toEqual(result);
    expect(sessions.operations).toEqual([]);
    expect(sessions.passwordChangeToken).toBe("restricted-access-1");
  });

  it("propaga los errores del gateway sin borrar la sesión", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.changePassword.mockRejectedValue(new AuthGatewayError("caído"));

    await expect(useCase.execute("actual", "nueva")).rejects.toBeInstanceOf(
      AuthGatewayError,
    );
    expect(sessions.operations).toEqual([]);
  });
});
