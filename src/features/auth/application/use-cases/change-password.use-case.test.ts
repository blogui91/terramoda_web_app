import { describe, expect, it } from "vitest";
import {
  createRepositoryMock,
  InMemorySessionStore,
} from "../../test-support/fakes";
import { AuthRepositoryError } from "../errors/auth-repository.error";
import { ChangePasswordUseCase } from "./change-password.use-case";

function setup(options: { token?: string | null } = {}) {
  const repository = createRepositoryMock();
  const sessions = new InMemorySessionStore();

  sessions.passwordChangeToken =
    options.token === undefined ? "restricted-access-1" : options.token;

  return {
    repository,
    sessions,
    useCase: new ChangePasswordUseCase(repository, sessions),
  };
}

describe("ChangePasswordUseCase", () => {
  it("responde no-session sin llamar al repositorio si no hay sesión restringida", async () => {
    const { repository, useCase } = setup({ token: null });

    const outcome = await useCase.execute("actual", "nueva");

    expect(outcome).toEqual({ kind: "no-session" });
    expect(repository.changePassword).not.toHaveBeenCalled();
  });

  it("autentica con el token de la sesión restringida", async () => {
    const { repository, useCase } = setup();
    repository.changePassword.mockResolvedValue({ kind: "changed" });

    await useCase.execute("actual", "nueva");

    expect(repository.changePassword).toHaveBeenCalledWith(
      "restricted-access-1",
      "actual",
      "nueva",
    );
  });

  it("borra todas las cookies de sesión después de un cambio exitoso", async () => {
    const { repository, sessions, useCase } = setup();
    repository.changePassword.mockResolvedValue({ kind: "changed" });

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
    const { repository, sessions, useCase } = setup();
    repository.changePassword.mockResolvedValue(result);

    const outcome = await useCase.execute("actual", "nueva");

    expect(outcome).toEqual(result);
    expect(sessions.operations).toEqual([]);
    expect(sessions.passwordChangeToken).toBe("restricted-access-1");
  });

  it("propaga los errores del repositorio sin borrar la sesión", async () => {
    const { repository, sessions, useCase } = setup();
    repository.changePassword.mockRejectedValue(
      new AuthRepositoryError("caído"),
    );

    await expect(useCase.execute("actual", "nueva")).rejects.toBeInstanceOf(
      AuthRepositoryError,
    );
    expect(sessions.operations).toEqual([]);
  });
});
