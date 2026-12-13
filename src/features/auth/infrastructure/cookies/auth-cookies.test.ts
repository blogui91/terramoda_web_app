import { afterEach, describe, expect, it, vi } from "vitest";

describe("auth-cookies", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("devuelve las opciones de cookie con httpOnly true, sameSite strict y path '/' cuando NODE_ENV no es 'production'", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "development");
    const mod = await import("./auth-cookies");

    const options = mod.baseCookieOptions();

    expect(options).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "strict",
      path: "/",
    });
  });

  it("devuelve las opciones de cookie con secure true cuando NODE_ENV es 'production'", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    const mod = await import("./auth-cookies");

    const options = mod.baseCookieOptions();

    expect(options).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
    });
  });

  it("las claves de cookie tienen prefijo '__Host-' cuando NODE_ENV es 'production'", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    const mod = await import("./auth-cookies");

    const { AUTH_COOKIE } = mod;

    expect(AUTH_COOKIE.access).toBe("__Host-tm_access");
    expect(AUTH_COOKIE.refresh).toBe("__Host-tm_refresh");
    expect(AUTH_COOKIE.passwordChange).toBe("__Host-tm_pwd_change");
    expect(AUTH_COOKIE.mfa).toBe("__Host-tm_mfa");
    expect(AUTH_COOKIE.active).toBe("__Host-tm_active");
    expect(AUTH_COOKIE.device).toBe("__Host-tm_device");
  });

  it("las claves de cookie no tienen prefijo cuando NODE_ENV no es 'production'", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    const mod = await import("./auth-cookies");

    const { AUTH_COOKIE } = mod;

    expect(AUTH_COOKIE.access).toBe("tm_access");
    expect(AUTH_COOKIE.refresh).toBe("tm_refresh");
    expect(AUTH_COOKIE.passwordChange).toBe("tm_pwd_change");
    expect(AUTH_COOKIE.mfa).toBe("tm_mfa");
    expect(AUTH_COOKIE.active).toBe("tm_active");
    expect(AUTH_COOKIE.device).toBe("tm_device");
  });
});
