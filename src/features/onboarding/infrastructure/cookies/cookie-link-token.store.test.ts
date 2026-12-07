import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeCookieJar } from "../../test-support/fakes";
import { CookieLinkTokenStore } from "./cookie-link-token.store";
import { LINK_COOKIE_MAX_AGE_SECONDS } from "./onboarding-cookies";

const NAME = "tm_onboarding";

function setup(initial: Record<string, string> = {}) {
  const jar = new FakeCookieJar(initial);

  return { jar, store: new CookieLinkTokenStore(async () => jar) };
}

describe("CookieLinkTokenStore", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("save", () => {
    it("guarda el token en una cookie HttpOnly, Lax, de ruta raíz y con vigencia de 2 horas", async () => {
      const { jar, store } = setup();

      await store.save("demo-valid-001");

      expect(jar.get(NAME)).toBe("demo-valid-001");
      expect(jar.optionsOf(NAME)).toEqual({
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
        maxAge: LINK_COOKIE_MAX_AGE_SECONDS,
      });
      expect(LINK_COOKIE_MAX_AGE_SECONDS).toBe(7200);
    });

    it("nunca usa SameSite=Strict, que se perdería en la redirección desde el correo", async () => {
      const { jar, store } = setup();

      await store.save("demo-valid-001");

      expect(jar.optionsOf(NAME)?.sameSite).toBe("lax");
    });

    it("pide Secure en producción", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const { jar, store } = setup();

      await store.save("demo-valid-001");

      expect(
        [...jar.cookies.values()].every((c) => c.options?.secure === true),
      ).toBe(true);
    });
  });

  describe("read", () => {
    it("devuelve el token guardado", async () => {
      const { store } = setup({ [NAME]: "demo-valid-001" });

      await expect(store.read()).resolves.toBe("demo-valid-001");
    });

    it("devuelve null cuando no hay cookie", async () => {
      const { store } = setup();

      await expect(store.read()).resolves.toBeNull();
    });

    it.each([
      ["vacía", ""],
      ["solo espacios", "   "],
      ["demasiado larga", "a".repeat(513)],
    ])("devuelve null cuando la cookie está %s", async (_name, value) => {
      const { store } = setup({ [NAME]: value });

      await expect(store.read()).resolves.toBeNull();
    });
  });

  describe("clear", () => {
    it("borra la cookie", async () => {
      const { jar, store } = setup({ [NAME]: "demo-valid-001" });

      await store.clear();

      expect(jar.deleted).toEqual([NAME]);
      await expect(store.read()).resolves.toBeNull();
    });
  });
});
