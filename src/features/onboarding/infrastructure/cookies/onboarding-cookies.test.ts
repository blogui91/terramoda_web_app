import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function load() {
  vi.resetModules();

  return import("./onboarding-cookies");
}

describe("onboarding-cookies", () => {
  it("usa el prefijo __Host- solo en producción", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await load()).ONBOARDING_COOKIE.link).toBe("__Host-tm_onboarding");

    vi.stubEnv("NODE_ENV", "development");
    expect((await load()).ONBOARDING_COOKIE.link).toBe("tm_onboarding");
  });

  it("las opciones base son HttpOnly, Lax y de ruta raíz, y Secure solo en producción", async () => {
    const { baseCookieOptions } = await load();

    vi.stubEnv("NODE_ENV", "production");
    expect(baseCookieOptions()).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });

    vi.stubEnv("NODE_ENV", "development");
    expect(baseCookieOptions().secure).toBe(false);
  });

  it("la cookie con prefijo __Host- cumple sus requisitos: Secure, ruta / y sin Domain", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { baseCookieOptions, ONBOARDING_COOKIE } = await load();
    const options = baseCookieOptions();

    expect(ONBOARDING_COOKIE.link.startsWith("__Host-")).toBe(true);
    expect(options.secure).toBe(true);
    expect(options.path).toBe("/");
    expect(options).not.toHaveProperty("domain");
  });
});
