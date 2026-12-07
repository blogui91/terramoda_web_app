import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  aChallenge,
  aPasswordChangeSession,
  aSession,
  createGatewayMock,
  FixedDeviceStore,
  InMemorySessionStore,
  NOW,
} from "../../test-support/fakes";
import { AuthGatewayError } from "../errors/auth-gateway-error";
import { LoginUseCase } from "./login.use-case";

const credentials = {
  phone: "+525500000001",
  password: "Terramoda-Dev#2026",
  portal: "employee",
} as const;

function setup() {
  const gateway = createGatewayMock();
  const sessions = new InMemorySessionStore();
  const devices = new FixedDeviceStore("device-42");

  return {
    gateway,
    sessions,
    useCase: new LoginUseCase(gateway, sessions, devices),
  };
}

describe("LoginUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("envía las credenciales y el dispositivo del navegador al gateway", async () => {
    const { gateway, useCase } = setup();
    gateway.login.mockResolvedValue({ kind: "invalid-credentials" });

    await useCase.execute(credentials);

    expect(gateway.login).toHaveBeenCalledWith(credentials, "device-42");
  });

  it("guarda la sesión con el reloj de actividad iniciado ahora", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.login.mockResolvedValue({
      kind: "authenticated",
      session: aSession({ role: "admin" }),
    });

    const outcome = await useCase.execute(credentials);

    expect(outcome).toEqual({ kind: "authenticated", role: "admin" });
    expect(sessions.accessToken).toBe("access-1");
    expect(sessions.refreshToken).toBe("refresh-1");
    expect(sessions.activity).toEqual({ startedAt: NOW, lastActivityAt: NOW });
  });

  it("nunca devuelve tokens a la capa de presentación", async () => {
    const { gateway, useCase } = setup();
    gateway.login.mockResolvedValue({
      kind: "authenticated",
      session: aSession(),
    });

    const outcome = await useCase.execute(credentials);
    const serialized = JSON.stringify(outcome);

    expect(serialized).not.toContain("access-1");
    expect(serialized).not.toContain("refresh-1");
  });

  it("guarda el reto MFA sin crear sesión", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.login.mockResolvedValue({
      kind: "mfa-required",
      challenge: aChallenge(),
    });

    const outcome = await useCase.execute(credentials);

    expect(outcome).toEqual({ kind: "mfa-required" });
    expect(sessions.mfaToken).toBe("mfa-token-1");
    expect(sessions.accessToken).toBeNull();
    expect(sessions.refreshToken).toBeNull();
    expect(sessions.activity).toBeNull();
  });

  it("guarda la sesión restringida cuando la contraseña es temporal", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.login.mockResolvedValue({
      kind: "password-change-required",
      session: aPasswordChangeSession(),
    });

    const outcome = await useCase.execute(credentials);

    expect(outcome).toEqual({ kind: "password-change-required" });
    expect(sessions.passwordChangeToken).toBe("restricted-access-1");
    expect(sessions.accessToken).toBeNull();
    expect(sessions.activity).toBeNull();
  });

  it.each([
    { kind: "invalid-credentials" },
    { kind: "locked" },
    { kind: "rate-limited", retryAfterSeconds: 30 },
  ] as const)("no guarda nada cuando el resultado es $kind", async (result) => {
    const { gateway, sessions, useCase } = setup();
    gateway.login.mockResolvedValue(result);

    const outcome = await useCase.execute(credentials);

    expect(outcome).toEqual(result);
    expect(sessions.operations).toEqual([]);
  });

  it("propaga los errores del gateway sin guardar nada", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.login.mockRejectedValue(new AuthGatewayError("caído"));

    await expect(useCase.execute(credentials)).rejects.toBeInstanceOf(
      AuthGatewayError,
    );
    expect(sessions.operations).toEqual([]);
  });
});
