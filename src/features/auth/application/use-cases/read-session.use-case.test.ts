import { describe, expect, it } from "vitest";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  IDLE_TIMEOUT_SECONDS,
} from "../../domain/session-activity";
import {
  after,
  anActivity,
  aValidVerification,
  createVerifierMock,
  InMemorySessionStore,
  NOW,
} from "../../test-support/fakes";
import { ReadSessionUseCase } from "./read-session.use-case";

function setup(stored: ConstructorParameters<typeof InMemorySessionStore>[0]) {
  const sessions = new InMemorySessionStore(stored);
  const verifier = createVerifierMock();

  return {
    sessions,
    verifier,
    useCase: new ReadSessionUseCase(sessions, verifier),
  };
}

describe("ReadSessionUseCase", () => {
  it("devuelve el usuario cuando todo es válido", async () => {
    const { verifier, useCase } = setup({
      accessToken: "access-1",
      activity: anActivity(),
    });
    verifier.verifyAccessToken.mockResolvedValue(aValidVerification());

    await expect(useCase.execute(after(NOW, 60))).resolves.toEqual({
      id: "user-1",
      role: "employee",
    });
    expect(verifier.verifyAccessToken).toHaveBeenCalledWith("access-1");
  });

  it("devuelve null si no hay token de acceso", async () => {
    const { verifier, useCase } = setup({ activity: anActivity() });

    await expect(useCase.execute(NOW)).resolves.toBeNull();
    expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("devuelve null si no hay marca de actividad válida", async () => {
    const { verifier, useCase } = setup({ accessToken: "access-1" });

    await expect(useCase.execute(NOW)).resolves.toBeNull();
    expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("devuelve null por inactividad sin verificar el token", async () => {
    const { verifier, useCase } = setup({
      accessToken: "access-1",
      activity: anActivity(),
    });

    await expect(
      useCase.execute(after(NOW, IDLE_TIMEOUT_SECONDS)),
    ).resolves.toBeNull();
    expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("devuelve null por duración absoluta aunque haya actividad reciente", async () => {
    const { verifier, useCase } = setup({
      accessToken: "access-1",
      activity: anActivity(NOW, after(NOW, ABSOLUTE_TIMEOUT_SECONDS - 5)),
    });

    await expect(
      useCase.execute(after(NOW, ABSOLUTE_TIMEOUT_SECONDS)),
    ).resolves.toBeNull();
    expect(verifier.verifyAccessToken).not.toHaveBeenCalled();
  });

  it.each([
    { status: "expired" },
    { status: "invalid" },
  ] as const)("devuelve null cuando el token está $status", async (verification) => {
    const { verifier, useCase } = setup({
      accessToken: "access-1",
      activity: anActivity(),
    });
    verifier.verifyAccessToken.mockResolvedValue(verification);

    await expect(useCase.execute(NOW)).resolves.toBeNull();
  });

  it("es de solo lectura: no escribe ni borra cookies", async () => {
    const { sessions, verifier, useCase } = setup({
      accessToken: "access-1",
      activity: anActivity(),
    });
    verifier.verifyAccessToken.mockResolvedValue(aValidVerification());

    await useCase.execute(NOW);

    expect(sessions.operations).toEqual([]);
  });
});
