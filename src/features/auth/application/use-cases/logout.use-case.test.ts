import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anActivity,
  createRepositoryMock,
  InMemorySessionStore,
} from "../../test-support/fakes";
import { AuthRepositoryError } from "../errors/auth-repository.error";
import { LogoutUseCase } from "./logout.use-case";

function setup(refreshToken: string | null = "refresh-1") {
  const repository = createRepositoryMock();
  const sessions = new InMemorySessionStore({
    accessToken: "access-1",
    refreshToken,
    activity: anActivity(),
  });

  return {
    repository,
    sessions,
    useCase: new LogoutUseCase(repository, sessions),
  };
}

describe("LogoutUseCase", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("revoca el refresh token en Ecomoda y borra las cookies", async () => {
    const { repository, sessions, useCase } = setup();

    await useCase.execute();

    expect(repository.logout).toHaveBeenCalledWith("refresh-1");
    expect(sessions.operations).toEqual(["clear"]);
    expect(sessions.refreshToken).toBeNull();
  });

  it("borra las cookies sin llamar al repositorio si no hay refresh token", async () => {
    const { repository, sessions, useCase } = setup(null);

    await useCase.execute();

    expect(repository.logout).not.toHaveBeenCalled();
    expect(sessions.operations).toEqual(["clear"]);
  });

  it("borra las cookies aunque Ecomoda no responda", async () => {
    const { repository, sessions, useCase } = setup();
    repository.logout.mockRejectedValue(new AuthRepositoryError("caído"));

    await expect(useCase.execute()).resolves.toBeUndefined();

    expect(sessions.operations).toEqual(["clear"]);
    expect(sessions.accessToken).toBeNull();
  });

  it("registra solo el nombre y el mensaje del error, nunca la causa", async () => {
    const { repository, useCase } = setup();
    repository.logout.mockRejectedValue(
      new AuthRepositoryError("caído", {
        cause: new Error("refresh-1 secreto"),
      }),
    );

    await useCase.execute();

    const logged = vi
      .mocked(console.error)
      .mock.calls.flat()
      .map(String)
      .join(" ");

    expect(logged).toContain("caído");
    expect(logged).not.toContain("secreto");
  });

  it("borra las cookies y vuelve a lanzar los errores inesperados", async () => {
    const { repository, sessions, useCase } = setup();
    repository.logout.mockRejectedValue(new TypeError("bug"));

    await expect(useCase.execute()).rejects.toBeInstanceOf(TypeError);

    expect(sessions.operations).toEqual(["clear"]);
  });
});
