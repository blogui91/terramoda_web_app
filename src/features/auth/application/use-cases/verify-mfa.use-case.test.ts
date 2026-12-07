import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  aPasswordChangeSession,
  aSession,
  createGatewayMock,
  FixedDeviceStore,
  InMemorySessionStore,
  NOW,
} from "../../test-support/fakes";
import { AuthGatewayError } from "../errors/auth-gateway-error";
import { VerifyMfaUseCase } from "./verify-mfa.use-case";

function setup(options: { challenge?: string | null } = {}) {
  const gateway = createGatewayMock();
  const sessions = new InMemorySessionStore();
  const challenge =
    options.challenge === undefined ? "mfa-token-1" : options.challenge;

  sessions.mfaToken = challenge;

  return {
    gateway,
    sessions,
    useCase: new VerifyMfaUseCase(
      gateway,
      sessions,
      new FixedDeviceStore("device-42"),
    ),
  };
}

describe("VerifyMfaUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("responde no-challenge sin llamar al gateway si no hay reto guardado", async () => {
    const { gateway, useCase } = setup({ challenge: null });

    const outcome = await useCase.execute("123456");

    expect(outcome).toEqual({ kind: "no-challenge" });
    expect(gateway.verifyMfa).not.toHaveBeenCalled();
  });

  it("envía el reto guardado, el código y el mismo dispositivo del login", async () => {
    const { gateway, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({ kind: "invalid-code" });

    await useCase.execute("123456");

    expect(gateway.verifyMfa).toHaveBeenCalledWith(
      "mfa-token-1",
      "123456",
      "device-42",
    );
  });

  it("crea la sesión, inicia el reloj de actividad y elimina el reto", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({
      kind: "authenticated",
      session: aSession({ role: "employee" }),
    });

    const outcome = await useCase.execute("123456");

    expect(outcome).toEqual({ kind: "authenticated", role: "employee" });
    expect(sessions.accessToken).toBe("access-1");
    expect(sessions.activity).toEqual({ startedAt: NOW, lastActivityAt: NOW });
    expect(sessions.mfaToken).toBeNull();
  });

  it("no devuelve tokens a la capa de presentación", async () => {
    const { gateway, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({
      kind: "authenticated",
      session: aSession(),
    });

    const serialized = JSON.stringify(await useCase.execute("123456"));

    expect(serialized).not.toContain("access-1");
    expect(serialized).not.toContain("refresh-1");
  });

  it("guarda la sesión restringida si además hay contraseña temporal", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({
      kind: "password-change-required",
      session: aPasswordChangeSession(),
    });

    const outcome = await useCase.execute("123456");

    expect(outcome).toEqual({ kind: "password-change-required" });
    expect(sessions.passwordChangeToken).toBe("restricted-access-1");
    expect(sessions.mfaToken).toBeNull();
  });

  it("conserva el reto cuando el código es incorrecto para permitir reintentos", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({ kind: "invalid-code" });

    const outcome = await useCase.execute("000000");

    expect(outcome).toEqual({ kind: "invalid-code" });
    expect(sessions.mfaToken).toBe("mfa-token-1");
    expect(sessions.operations).toEqual([]);
  });

  it("conserva el reto y reporta el límite de peticiones", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.verifyMfa.mockResolvedValue({
      kind: "rate-limited",
      retryAfterSeconds: 12,
    });

    const outcome = await useCase.execute("000000");

    expect(outcome).toEqual({ kind: "rate-limited", retryAfterSeconds: 12 });
    expect(sessions.mfaToken).toBe("mfa-token-1");
  });

  it("propaga los errores del gateway", async () => {
    const { gateway, useCase } = setup();
    gateway.verifyMfa.mockRejectedValue(new AuthGatewayError("caído"));

    await expect(useCase.execute("123456")).rejects.toBeInstanceOf(
      AuthGatewayError,
    );
  });
});
