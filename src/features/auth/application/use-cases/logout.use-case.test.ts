import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anActivity,
  createGatewayMock,
  InMemorySessionStore,
} from "../../test-support/fakes";
import { AuthGatewayError } from "../errors/auth-gateway-error";
import { LogoutUseCase } from "./logout.use-case";

function setup(refreshToken: string | null = "refresh-1") {
  const gateway = createGatewayMock();
  const sessions = new InMemorySessionStore({
    accessToken: "access-1",
    refreshToken,
    activity: anActivity(),
  });

  return { gateway, sessions, useCase: new LogoutUseCase(gateway, sessions) };
}

describe("LogoutUseCase", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("revoca el refresh token en Ecomoda y borra las cookies", async () => {
    const { gateway, sessions, useCase } = setup();

    await useCase.execute();

    expect(gateway.logout).toHaveBeenCalledWith("refresh-1");
    expect(sessions.operations).toEqual(["clear"]);
    expect(sessions.refreshToken).toBeNull();
  });

  it("borra las cookies sin llamar al gateway si no hay refresh token", async () => {
    const { gateway, sessions, useCase } = setup(null);

    await useCase.execute();

    expect(gateway.logout).not.toHaveBeenCalled();
    expect(sessions.operations).toEqual(["clear"]);
  });

  it("borra las cookies aunque Ecomoda no responda", async () => {
    const { gateway, sessions, useCase } = setup();
    gateway.logout.mockRejectedValue(new AuthGatewayError("caído"));

    await expect(useCase.execute()).resolves.toBeUndefined();

    expect(sessions.operations).toEqual(["clear"]);
    expect(sessions.accessToken).toBeNull();
  });

  it("registra solo el nombre y el mensaje del error, nunca la causa", async () => {
    const { gateway, useCase } = setup();
    gateway.logout.mockRejectedValue(
      new AuthGatewayError("caído", { cause: new Error("refresh-1 secreto") }),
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
    const { gateway, sessions, useCase } = setup();
    gateway.logout.mockRejectedValue(new TypeError("bug"));

    await expect(useCase.execute()).rejects.toBeInstanceOf(TypeError);

    expect(sessions.operations).toEqual(["clear"]);
  });
});
