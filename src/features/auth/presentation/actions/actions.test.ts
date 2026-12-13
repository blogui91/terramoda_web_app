import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";

class RedirectSignal extends Error {
  constructor(readonly location: string) {
    super(`REDIRECT:${location}`);
  }
}

const composition = vi.hoisted(() => ({
  createLoginUseCase: vi.fn(),
  createVerifyMfaUseCase: vi.fn(),
  createChangePasswordUseCase: vi.fn(),
  createLogoutUseCase: vi.fn(),
}));

vi.mock("../../composition", () => composition);
vi.mock("next/navigation", () => ({
  redirect: (location: string): never => {
    throw new RedirectSignal(location);
  },
}));

import { changePasswordAction } from "./change-password.action";
import { loginAction } from "./login.action";
import { logoutAction } from "./logout.action";
import { verifyMfaAction } from "./verify-mfa.action";

function form(values: Record<string, string>): FormData {
  const data = new FormData();

  for (const [name, value] of Object.entries(values)) data.set(name, value);

  return data;
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => {
      throw new Error("Se esperaba una redirección");
    },
    (e: unknown) => e,
  );

  if (!(error instanceof RedirectSignal)) throw error;

  return error.location;
}

function useCaseReturning(factory: ReturnType<typeof vi.fn>, outcome: unknown) {
  const execute = vi.fn().mockResolvedValue(outcome);

  factory.mockReturnValue({ execute });

  return execute;
}

function useCaseFailingWith(factory: ReturnType<typeof vi.fn>, error: unknown) {
  const execute = vi.fn().mockRejectedValue(error);

  factory.mockReturnValue({ execute });

  return execute;
}

beforeEach(() => {
  for (const mock of Object.values(composition)) mock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loginAction", () => {
  const valid = {
    phone: "55 0000 0001",
    password: "Terramoda-Dev#2026",
    portal: "employee",
  };

  it("devuelve invalid-input con errores por campo sin llamar al caso de uso", async () => {
    const result = await loginAction(null, form({ ...valid, phone: "123" }));

    expect(result).toMatchObject({ kind: "invalid-input" });
    expect(composition.createLoginUseCase).not.toHaveBeenCalled();
  });

  it("normaliza el teléfono antes de llamar al caso de uso", async () => {
    const execute = useCaseReturning(composition.createLoginUseCase, {
      kind: "invalid-credentials",
    });

    await loginAction(null, form(valid));

    expect(execute).toHaveBeenCalledWith({
      phone: "+525500000001",
      password: "Terramoda-Dev#2026",
      portal: "employee",
    });
  });

  it.each([
    [{ kind: "authenticated", role: "employee" }, "/"],
    [{ kind: "authenticated", role: "admin" }, "/"],
    [{ kind: "mfa-required" }, "/login/mfa"],
    [{ kind: "password-change-required" }, "/change-password"],
  ])("redirige según el resultado %j", async (outcome, destination) => {
    useCaseReturning(composition.createLoginUseCase, outcome);

    expect(await redirectOf(loginAction(null, form(valid)))).toBe(destination);
  });

  it.each([
    { kind: "invalid-credentials" },
    { kind: "locked" },
    { kind: "rate-limited", retryAfterSeconds: 10 },
  ])("devuelve el resultado %j sin redirigir", async (outcome) => {
    useCaseReturning(composition.createLoginUseCase, outcome);

    await expect(loginAction(null, form(valid))).resolves.toEqual(outcome);
  });

  it("devuelve unavailable y registra solo nombre y mensaje cuando falla el repositorio", async () => {
    useCaseFailingWith(
      composition.createLoginUseCase,
      new AuthRepositoryError("caído", {
        cause: new Error("detalle-sensible"),
      }),
    );

    const result = await loginAction(null, form(valid));
    const logged = vi
      .mocked(console.error)
      .mock.calls.flat()
      .map(String)
      .join(" ");

    expect(result).toEqual({ kind: "unavailable" });
    expect(logged).toContain("caído");
    expect(logged).not.toContain("detalle-sensible");
  });

  it("no imprime nada en consola con console.log al fallar", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    useCaseFailingWith(
      composition.createLoginUseCase,
      new AuthRepositoryError("caído", { cause: new Error("detalle") }),
    );

    await loginAction(null, form(valid));

    expect(log).not.toHaveBeenCalled();
  });

  it("vuelve a lanzar los errores inesperados", async () => {
    useCaseFailingWith(composition.createLoginUseCase, new TypeError("bug"));

    await expect(loginAction(null, form(valid))).rejects.toBeInstanceOf(
      TypeError,
    );
  });
});

describe("verifyMfaAction", () => {
  it("devuelve invalid-input sin llamar al caso de uso si el código no tiene forma válida", async () => {
    const result = await verifyMfaAction(null, form({ code: "12" }));

    expect(result).toEqual({ kind: "invalid-input" });
    expect(composition.createVerifyMfaUseCase).not.toHaveBeenCalled();
  });

  it("normaliza el código antes de llamar al caso de uso", async () => {
    const execute = useCaseReturning(composition.createVerifyMfaUseCase, {
      kind: "invalid-code",
    });

    await verifyMfaAction(null, form({ code: "a1b2-c3d4e5" }));

    expect(execute).toHaveBeenCalledWith("A1B2-C3D4E5");
  });

  it.each([
    [{ kind: "authenticated", role: "employee" }, "/"],
    [{ kind: "no-challenge" }, "/login"],
    [{ kind: "password-change-required" }, "/change-password"],
  ])("redirige según el resultado %j", async (outcome, destination) => {
    useCaseReturning(composition.createVerifyMfaUseCase, outcome);

    expect(
      await redirectOf(verifyMfaAction(null, form({ code: "123456" }))),
    ).toBe(destination);
  });

  it.each([
    { kind: "invalid-code" },
    { kind: "rate-limited", retryAfterSeconds: 5 },
  ])("devuelve el resultado %j sin redirigir", async (outcome) => {
    useCaseReturning(composition.createVerifyMfaUseCase, outcome);

    await expect(
      verifyMfaAction(null, form({ code: "123456" })),
    ).resolves.toEqual(outcome);
  });

  it("devuelve unavailable cuando falla el repositorio", async () => {
    useCaseFailingWith(
      composition.createVerifyMfaUseCase,
      new AuthRepositoryError("caído"),
    );

    await expect(
      verifyMfaAction(null, form({ code: "123456" })),
    ).resolves.toEqual({ kind: "unavailable" });
  });

  it("vuelve a lanzar los errores inesperados", async () => {
    useCaseFailingWith(
      composition.createVerifyMfaUseCase,
      new TypeError("bug"),
    );

    await expect(
      verifyMfaAction(null, form({ code: "123456" })),
    ).rejects.toBeInstanceOf(TypeError);
  });
});

describe("changePasswordAction", () => {
  const valid = {
    currentPassword: "Terramoda-Dev#2026",
    newPassword: "Nueva-Clave#2026x",
    confirmPassword: "Nueva-Clave#2026x",
  };

  it("devuelve invalid-input con los errores por campo sin llamar al caso de uso", async () => {
    const result = await changePasswordAction(
      null,
      form({ ...valid, newPassword: "corta", confirmPassword: "corta" }),
    );

    expect(result).toMatchObject({
      kind: "invalid-input",
      fieldErrors: { newPassword: expect.any(Array) },
    });
    expect(composition.createChangePasswordUseCase).not.toHaveBeenCalled();
  });

  it("no incluye las contraseñas escritas en los errores devueltos", async () => {
    const result = await changePasswordAction(
      null,
      form({ ...valid, newPassword: "corta", confirmPassword: "otra" }),
    );

    expect(JSON.stringify(result)).not.toContain("Terramoda-Dev#2026");
    expect(JSON.stringify(result)).not.toContain("corta");
  });

  it("envía solo la contraseña actual y la nueva al caso de uso", async () => {
    const execute = useCaseReturning(composition.createChangePasswordUseCase, {
      kind: "wrong-current-password",
    });

    await changePasswordAction(null, form(valid));

    expect(execute).toHaveBeenCalledWith(
      "Terramoda-Dev#2026",
      "Nueva-Clave#2026x",
    );
  });

  it.each([
    [{ kind: "changed" }, "/login?notice=password-changed"],
    [{ kind: "no-session" }, "/login?notice=password-change-expired"],
  ])("redirige según el resultado %j", async (outcome, destination) => {
    useCaseReturning(composition.createChangePasswordUseCase, outcome);

    expect(await redirectOf(changePasswordAction(null, form(valid)))).toBe(
      destination,
    );
  });

  it.each([
    { kind: "wrong-current-password" },
    { kind: "password-rejected" },
    { kind: "rate-limited", retryAfterSeconds: 3 },
  ])("devuelve el resultado %j sin redirigir", async (outcome) => {
    useCaseReturning(composition.createChangePasswordUseCase, outcome);

    await expect(changePasswordAction(null, form(valid))).resolves.toEqual(
      outcome,
    );
  });

  it("devuelve unavailable cuando falla el repositorio", async () => {
    useCaseFailingWith(
      composition.createChangePasswordUseCase,
      new AuthRepositoryError("caído"),
    );

    await expect(changePasswordAction(null, form(valid))).resolves.toEqual({
      kind: "unavailable",
    });
  });
});

describe("logoutAction", () => {
  it("cierra la sesión y redirige al login", async () => {
    const execute = useCaseReturning(
      composition.createLogoutUseCase,
      undefined,
    );

    expect(await redirectOf(logoutAction())).toBe("/login");
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("no redirige antes de terminar el cierre de sesión", async () => {
    const order: string[] = [];
    composition.createLogoutUseCase.mockReturnValue({
      execute: async () => {
        await Promise.resolve();
        order.push("cerrado");
      },
    });

    await redirectOf(logoutAction().finally(() => order.push("redirigido")));

    expect(order).toEqual(["cerrado", "redirigido"]);
  });
});
