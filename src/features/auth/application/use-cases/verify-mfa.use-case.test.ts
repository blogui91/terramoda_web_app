import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  aPasswordChangeSession,
  aSession,
  createRepositoryMock,
  FixedDeviceStore,
  InMemorySessionStore,
  NOW,
} from "../../test-support/fakes";
import { AuthRepositoryError } from "../errors/auth-repository.error";
import { VerifyMfaUseCase } from "./verify-mfa.use-case";

function setup(options: { challenge?: string | null } = {}) {
  const repository = createRepositoryMock();
  const sessions = new InMemorySessionStore();
  const challenge =
    options.challenge === undefined ? "mfa-token-1" : options.challenge;

  sessions.mfaToken = challenge;

  return {
    repository,
    sessions,
    useCase: new VerifyMfaUseCase(
      repository,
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

  it("responde no-challenge sin llamar al repositorio si no hay reto guardado", async () => {
    const { repository, useCase } = setup({ challenge: null });

    const outcome = await useCase.execute("123456");

    expect(outcome).toEqual({ kind: "no-challenge" });
    expect(repository.verifyMfa).not.toHaveBeenCalled();
  });

  it("envía el reto guardado, el código y el mismo dispositivo del login", async () => {
    const { repository, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({ kind: "invalid-code" });

    await useCase.execute("123456");

    expect(repository.verifyMfa).toHaveBeenCalledWith(
      "mfa-token-1",
      "123456",
      "device-42",
    );
  });

  it("crea la sesión, inicia el reloj de actividad y elimina el reto", async () => {
    const { repository, sessions, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({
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
    const { repository, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({
      kind: "authenticated",
      session: aSession(),
    });

    const serialized = JSON.stringify(await useCase.execute("123456"));

    expect(serialized).not.toContain("access-1");
    expect(serialized).not.toContain("refresh-1");
  });

  it("guarda la sesión restringida si además hay contraseña temporal", async () => {
    const { repository, sessions, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({
      kind: "password-change-required",
      session: aPasswordChangeSession(),
    });

    const outcome = await useCase.execute("123456");

    expect(outcome).toEqual({ kind: "password-change-required" });
    expect(sessions.passwordChangeToken).toBe("restricted-access-1");
    expect(sessions.mfaToken).toBeNull();
  });

  it("conserva el reto cuando el código es incorrecto para permitir reintentos", async () => {
    const { repository, sessions, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({ kind: "invalid-code" });

    const outcome = await useCase.execute("000000");

    expect(outcome).toEqual({ kind: "invalid-code" });
    expect(sessions.mfaToken).toBe("mfa-token-1");
    expect(sessions.operations).toEqual([]);
  });

  it("conserva el reto y reporta el límite de peticiones", async () => {
    const { repository, sessions, useCase } = setup();
    repository.verifyMfa.mockResolvedValue({
      kind: "rate-limited",
      retryAfterSeconds: 12,
    });

    const outcome = await useCase.execute("000000");

    expect(outcome).toEqual({ kind: "rate-limited", retryAfterSeconds: 12 });
    expect(sessions.mfaToken).toBe("mfa-token-1");
  });

  it("propaga los errores del repositorio", async () => {
    const { repository, useCase } = setup();
    repository.verifyMfa.mockRejectedValue(new AuthRepositoryError("caído"));

    await expect(useCase.execute("123456")).rejects.toBeInstanceOf(
      AuthRepositoryError,
    );
  });
});
