import { afterEach, describe, expect, it, vi } from "vitest";
import { getNextCookieJar } from "./next-cookie.jar";
import { baseCookieOptions } from "./onboarding-cookies";

// Mock next/headers
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

import { cookies } from "next/headers";

describe("next-cookie.jar", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("devuelve un CookieJar que obtiene el valor correcto", async () => {
    const store = {
      get: vi.fn((name: string) => {
        if (name === "foo") return { value: "bar" };
        return undefined;
      }),
      set: vi.fn(),
    };
    vi.mocked(cookies).mockResolvedValue(
      store as unknown as Awaited<ReturnType<typeof cookies>>,
    );

    const jar = await getNextCookieJar();

    expect(jar.get("foo")).toBe("bar");
    expect(jar.get("missing")).toBeUndefined();
  });

  it("devuelve un CookieJar que establece un cookie con las opciones pasadas", async () => {
    const store = {
      get: vi.fn(),
      set: vi.fn(),
    };
    vi.mocked(cookies).mockResolvedValue(
      store as unknown as Awaited<ReturnType<typeof cookies>>,
    );

    const jar = await getNextCookieJar();

    const options = {
      httpOnly: true,
      secure: false,
      sameSite: "lax" as const,
      path: "/",
    };
    jar.set("session", "abc123", options);

    expect(store.set).toHaveBeenCalledWith("session", "abc123", options);
  });

  it("devuelve un CookieJar que elimina un cookie usando maxAge 0 y las opciones base", async () => {
    const store = {
      get: vi.fn(),
      set: vi.fn(),
    };
    vi.mocked(cookies).mockResolvedValue(
      store as unknown as Awaited<ReturnType<typeof cookies>>,
    );

    const jar = await getNextCookieJar();

    jar.delete("token");

    expect(store.set).toHaveBeenCalledWith(
      "token",
      "",
      expect.objectContaining({
        ...baseCookieOptions(),
        maxAge: 0,
      }),
    );
  });

  it("las opciones base dependen del entorno NODE_ENV", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const prodOptions = baseCookieOptions();
    expect(prodOptions.secure).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    const devOptions = baseCookieOptions();
    expect(devOptions.secure).toBe(false);
  });
});
