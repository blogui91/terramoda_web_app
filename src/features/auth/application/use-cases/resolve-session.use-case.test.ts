import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  IDLE_TIMEOUT_SECONDS,
} from "../../domain/session-activity";
import {
  after,
  anActivity,
  aSession,
  aValidVerification,
  createRepositoryMock,
  createVerifierMock,
  FixedDeviceStore,
  InMemorySessionStore,
  NOW,
} from "../../test-support/fakes";
import { AuthRepositoryError } from "../errors/auth-repository.error";
import { LogoutUseCase } from "./logout.use-case";
import { ResolveSessionUseCase } from "./resolve-session.use-case";

function setup(stored: ConstructorParameters<typeof InMemorySessionStore>[0]) {
  const repository = createRepositoryMock();
  const sessions = new InMemorySessionStore(stored);
  const verifier = createVerifierMock();
  const devices = new FixedDeviceStore("device-42");
  const useCase = new ResolveSessionUseCase(
    repository,
    sessions,
    devices,
    verifier,
    new LogoutUseCase(repository, sessions),
  );

  return { repository, sessions, verifier, useCase };
}

const activeSession = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  activity: anActivity(NOW, NOW),
};

describe("ResolveSessionUseCase", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("sin sesión o con sesión inconsistente", () => {
    it("devuelve anonymous sin tocar nada cuando no hay cookies", async () => {
      const { repository, sessions, useCase } = setup({});

      await expect(useCase.execute({ now: NOW })).resolves.toEqual({
        kind: "anonymous",
      });
      expect(sessions.operations).toEqual([]);
      expect(repository.logout).not.toHaveBeenCalled();
    });

    it("cierra la sesión por 'idle' si hay tokens pero la marca de actividad falta o es inválida", async () => {
      const { repository, sessions, useCase } = setup({
        accessToken: "access-1",
        refreshToken: "refresh-1",
        activity: null,
      });

      await expect(useCase.execute({ now: NOW })).resolves.toEqual({
        kind: "ended",
        reason: "idle",
      });
      expect(repository.logout).toHaveBeenCalledWith("refresh-1");
      expect(sessions.operations).toEqual(["clear"]);
    });
  });

  describe("límites de tiempo", () => {
    it("termina por inactividad exactamente en el límite", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);

      const result = await useCase.execute({
        now: after(NOW, IDLE_TIMEOUT_SECONDS),
      });

      expect(result).toEqual({ kind: "ended", reason: "idle" });
      expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
      expect(repository.logout).toHaveBeenCalledWith("refresh-1");
      expect(sessions.refreshToken).toBeNull();
    });

    it("termina por duración absoluta aunque haya habido actividad reciente", async () => {
      const { verifier, useCase } = setup({
        ...activeSession,
        activity: anActivity(NOW, after(NOW, ABSOLUTE_TIMEOUT_SECONDS - 5)),
      });

      const result = await useCase.execute({
        now: after(NOW, ABSOLUTE_TIMEOUT_SECONDS),
      });

      expect(result).toEqual({ kind: "ended", reason: "absolute" });
      expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
    });
  });

  describe("access token vigente", () => {
    it("autentica, registra la actividad y no llama a refresh", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      const now = after(NOW, 120);
      verifier.verifyAccessToken.mockResolvedValue(
        aValidVerification({ expiresAt: after(now, 10 * 60) }),
      );

      const result = await useCase.execute({ now });

      expect(result).toEqual({
        kind: "authenticated",
        user: { id: "user-1", role: "employee" },
      });
      expect(sessions.activity).toEqual({
        startedAt: NOW,
        lastActivityAt: now,
      });
      expect(sessions.operations).toEqual(["saveActivity"]);
      expect(repository.refresh).not.toHaveBeenCalled();
    });

    it("no registra actividad cuando la petición no cuenta como actividad", async () => {
      const { sessions, verifier, useCase } = setup(activeSession);
      const now = after(NOW, 120);
      verifier.verifyAccessToken.mockResolvedValue(
        aValidVerification({ expiresAt: after(now, 10 * 60) }),
      );

      const result = await useCase.execute({ now, countsAsActivity: false });

      expect(result.kind).toBe("authenticated");
      expect(sessions.operations).toEqual([]);
      expect(sessions.activity).toEqual(activeSession.activity);
    });

    it("termina por 'invalid' y borra todo si el token no es de confianza", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken.mockResolvedValue({ status: "invalid" });

      const result = await useCase.execute({ now: after(NOW, 10) });

      expect(result).toEqual({ kind: "ended", reason: "invalid" });
      expect(repository.refresh).not.toHaveBeenCalled();
      expect(sessions.operations).toEqual(["clear"]);
    });
  });

  describe("renovación", () => {
    it("renueva cuando al token le queda un minuto o menos", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      const now = after(NOW, 120);
      const renewed = aSession({
        accessToken: "access-2",
        refreshToken: "refresh-2",
      });
      verifier.verifyAccessToken
        .mockResolvedValueOnce(
          aValidVerification({ expiresAt: after(now, 60) }),
        )
        .mockResolvedValueOnce(aValidVerification());
      repository.refresh.mockResolvedValue({
        kind: "refreshed",
        session: renewed,
      });

      const result = await useCase.execute({ now });

      expect(result.kind).toBe("authenticated");
      expect(repository.refresh).toHaveBeenCalledWith("refresh-1", "device-42");
      expect(sessions.accessToken).toBe("access-2");
      expect(sessions.refreshToken).toBe("refresh-2");
    });

    it("no reinicia el límite absoluto de 8 horas al renovar", async () => {
      const startedAt = NOW;
      const now = after(NOW, 3 * 60 * 60);
      const { repository, sessions, verifier, useCase } = setup({
        ...activeSession,
        activity: anActivity(startedAt, after(now, -30)),
      });
      verifier.verifyAccessToken
        .mockResolvedValueOnce({ status: "expired" })
        .mockResolvedValueOnce(aValidVerification());
      repository.refresh.mockResolvedValue({
        kind: "refreshed",
        session: aSession({ accessToken: "access-2" }),
      });

      await useCase.execute({ now });

      expect(sessions.activity).toEqual({ startedAt, lastActivityAt: now });
    });

    it("renueva cuando el access token ya expiró", async () => {
      const { repository, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken
        .mockResolvedValueOnce({ status: "expired" })
        .mockResolvedValueOnce(aValidVerification());
      repository.refresh.mockResolvedValue({
        kind: "refreshed",
        session: aSession({ accessToken: "access-2" }),
      });

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result.kind).toBe("authenticated");
      expect(repository.refresh).toHaveBeenCalledTimes(1);
    });

    it("renueva cuando falta la cookie del access token pero hay refresh token", async () => {
      const { repository, sessions, verifier, useCase } = setup({
        accessToken: null,
        refreshToken: "refresh-1",
        activity: anActivity(),
      });
      verifier.verifyAccessToken.mockResolvedValue(aValidVerification());
      repository.refresh.mockResolvedValue({
        kind: "refreshed",
        session: aSession({ accessToken: "access-2" }),
      });

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result.kind).toBe("authenticated");
      expect(repository.refresh).toHaveBeenCalledWith("refresh-1", "device-42");
      expect(sessions.accessToken).toBe("access-2");
    });

    it("termina por 'invalid' si el token expiró y no hay refresh token", async () => {
      const { repository, verifier, useCase } = setup({
        accessToken: "access-1",
        refreshToken: null,
        activity: anActivity(),
      });
      verifier.verifyAccessToken.mockResolvedValue({ status: "expired" });

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result).toEqual({ kind: "ended", reason: "invalid" });
      expect(repository.refresh).not.toHaveBeenCalled();
    });

    it("termina por 'rejected' y limpia la sesión cuando Ecomoda rechaza el refresh", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken.mockResolvedValue({ status: "expired" });
      repository.refresh.mockResolvedValue({ kind: "rejected" });

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result).toEqual({ kind: "ended", reason: "rejected" });
      expect(sessions.operations).toEqual(["clear"]);
    });

    it("no guarda la sesión renovada si su token no pasa la verificación", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken
        .mockResolvedValueOnce({ status: "expired" })
        .mockResolvedValueOnce({ status: "invalid" });
      repository.refresh.mockResolvedValue({
        kind: "refreshed",
        session: aSession({ accessToken: "forged" }),
      });

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result).toEqual({ kind: "ended", reason: "invalid" });
      expect(sessions.accessToken).toBeNull();
      expect(sessions.operations).not.toContain("saveSession");
    });
  });

  describe("fallas transitorias de Ecomoda", () => {
    it("mantiene la sesión si el token actual aún es válido", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      const now = after(NOW, 120);
      verifier.verifyAccessToken.mockResolvedValue(
        aValidVerification({ expiresAt: after(now, 30) }),
      );
      repository.refresh.mockRejectedValue(new AuthRepositoryError("caído"));

      const result = await useCase.execute({ now });

      expect(result).toEqual({
        kind: "authenticated",
        user: { id: "user-1", role: "employee" },
      });
      expect(sessions.refreshToken).toBe("refresh-1");
      expect(sessions.operations).toEqual(["saveActivity"]);
    });

    it("devuelve unavailable sin cerrar la sesión si el token ya expiró", async () => {
      const { repository, sessions, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken.mockResolvedValue({ status: "expired" });
      repository.refresh.mockRejectedValue(new AuthRepositoryError("caído"));

      const result = await useCase.execute({ now: after(NOW, 30) });

      expect(result).toEqual({ kind: "unavailable" });
      expect(sessions.refreshToken).toBe("refresh-1");
      expect(sessions.operations).toEqual([]);
      expect(repository.logout).not.toHaveBeenCalled();
    });

    it("vuelve a lanzar los errores que no son del repositorio", async () => {
      const { repository, verifier, useCase } = setup(activeSession);
      verifier.verifyAccessToken.mockResolvedValue({ status: "expired" });
      repository.refresh.mockRejectedValue(new TypeError("bug"));

      await expect(
        useCase.execute({ now: after(NOW, 30) }),
      ).rejects.toBeInstanceOf(TypeError);
    });
  });
});
