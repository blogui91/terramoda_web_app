import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  IDLE_TIMEOUT_SECONDS,
} from "../../domain/session-activity";
import {
  aChallenge,
  after,
  anActivity,
  aPasswordChangeSession,
  aSession,
  FakeCookieJar,
  NOW,
} from "../../test-support/fakes";
import { decodeActivity, encodeActivity } from "./activity-cookie";
import { AUTH_COOKIE } from "./auth-cookies";
import { CookieSessionStore } from "./cookie-session.store";

const SECRET = "s".repeat(43);

function setup(initial: Record<string, string> = {}) {
  const jar = new FakeCookieJar(initial);

  return { jar, store: new CookieSessionStore(async () => jar) };
}

const SESSION_COOKIE_NAMES = [
  AUTH_COOKIE.access,
  AUTH_COOKIE.refresh,
  AUTH_COOKIE.active,
  AUTH_COOKIE.passwordChange,
  AUTH_COOKIE.mfa,
];

describe("CookieSessionStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubEnv("AUTH_SESSION_SECRET", SECRET);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  describe("saveSession", () => {
    it("escribe access, refresh y marca de actividad con atributos de seguridad", async () => {
      const { jar, store } = setup();
      const session = aSession();

      await store.saveSession(session, anActivity());

      for (const name of [
        AUTH_COOKIE.access,
        AUTH_COOKIE.refresh,
        AUTH_COOKIE.active,
      ]) {
        expect(jar.optionsOf(name)).toMatchObject({
          httpOnly: true,
          sameSite: "strict",
          path: "/",
        });
      }
      expect(jar.get(AUTH_COOKIE.access)).toBe("access-1");
      expect(jar.get(AUTH_COOKIE.refresh)).toBe("refresh-1");
      expect(jar.optionsOf(AUTH_COOKIE.access)?.expires).toEqual(
        session.accessTokenExpiresAt,
      );
    });

    it("firma la marca de actividad y la hace expirar con el límite de inactividad", async () => {
      const { jar, store } = setup();
      const activity = anActivity(NOW, NOW);

      await store.saveSession(aSession(), activity);

      expect(decodeActivity(jar.get(AUTH_COOKIE.active) ?? "", SECRET)).toEqual(
        activity,
      );
      expect(jar.optionsOf(AUTH_COOKIE.active)?.maxAge).toBe(
        IDLE_TIMEOUT_SECONDS,
      );
    });

    it("la cookie de refresh vive el tiempo absoluto restante, no 8 horas completas", async () => {
      const { jar, store } = setup();

      await store.saveSession(
        aSession(),
        anActivity(after(NOW, -2 * 3600), NOW),
      );

      expect(jar.optionsOf(AUTH_COOKIE.refresh)?.maxAge).toBe(
        ABSOLUTE_TIMEOUT_SECONDS - 2 * 3600,
      );
    });

    it("la cookie de refresh dura 8 horas al iniciar sesión", async () => {
      const { jar, store } = setup();

      await store.saveSession(aSession(), anActivity());

      expect(jar.optionsOf(AUTH_COOKIE.refresh)?.maxAge).toBe(
        ABSOLUTE_TIMEOUT_SECONDS,
      );
    });

    it("nunca usa un maxAge menor a un segundo aunque el límite absoluto ya pasó", async () => {
      const { jar, store } = setup();

      await store.saveSession(
        aSession(),
        anActivity(after(NOW, -(ABSOLUTE_TIMEOUT_SECONDS + 100)), NOW),
      );

      expect(jar.optionsOf(AUTH_COOKIE.refresh)?.maxAge).toBe(1);
    });

    it("elimina el reto MFA y la sesión restringida", async () => {
      const { jar, store } = setup({
        [AUTH_COOKIE.mfa]: "mfa",
        [AUTH_COOKIE.passwordChange]: "restricted",
      });

      await store.saveSession(aSession(), anActivity());

      expect(jar.get(AUTH_COOKIE.mfa)).toBeUndefined();
      expect(jar.get(AUTH_COOKIE.passwordChange)).toBeUndefined();
    });
  });

  describe("read", () => {
    it("devuelve todo nulo cuando no hay cookies", async () => {
      const { store } = setup();

      await expect(store.read()).resolves.toEqual({
        accessToken: null,
        refreshToken: null,
        activity: null,
      });
    });

    it("devuelve los tokens y la actividad firmada", async () => {
      const activity = anActivity(NOW, after(NOW, 30));
      const { store } = setup({
        [AUTH_COOKIE.access]: "access-1",
        [AUTH_COOKIE.refresh]: "refresh-1",
        [AUTH_COOKIE.active]: encodeActivity(activity, SECRET),
      });

      await expect(store.read()).resolves.toEqual({
        accessToken: "access-1",
        refreshToken: "refresh-1",
        activity,
      });
    });

    it("trata como ausente una marca de actividad manipulada", async () => {
      const forged = encodeActivity(anActivity(), "x".repeat(43));
      const { store } = setup({
        [AUTH_COOKIE.access]: "access-1",
        [AUTH_COOKIE.active]: forged,
      });

      const stored = await store.read();

      expect(stored.activity).toBeNull();
    });
  });

  describe("saveActivity", () => {
    it("actualiza solo la marca de actividad", async () => {
      const { jar, store } = setup({
        [AUTH_COOKIE.access]: "access-1",
        [AUTH_COOKIE.refresh]: "refresh-1",
      });
      const activity = anActivity(NOW, after(NOW, 60));

      await store.saveActivity(activity);

      expect(decodeActivity(jar.get(AUTH_COOKIE.active) ?? "", SECRET)).toEqual(
        activity,
      );
      expect(jar.get(AUTH_COOKIE.access)).toBe("access-1");
      expect(jar.get(AUTH_COOKIE.refresh)).toBe("refresh-1");
      expect(jar.deleted).toEqual([]);
    });
  });

  describe("reto MFA", () => {
    it("guarda el reto con su vencimiento y elimina el resto de cookies de sesión", async () => {
      const { jar, store } = setup({
        [AUTH_COOKIE.access]: "access-1",
        [AUTH_COOKIE.refresh]: "refresh-1",
        [AUTH_COOKIE.active]: "x",
        [AUTH_COOKIE.passwordChange]: "restricted",
      });
      const challenge = aChallenge();

      await store.saveMfaChallenge(challenge);

      expect(jar.get(AUTH_COOKIE.mfa)).toBe("mfa-token-1");
      expect(jar.optionsOf(AUTH_COOKIE.mfa)).toMatchObject({
        httpOnly: true,
        sameSite: "strict",
        expires: challenge.expiresAt,
      });
      for (const name of SESSION_COOKIE_NAMES.filter(
        (n) => n !== AUTH_COOKIE.mfa,
      )) {
        expect(jar.get(name)).toBeUndefined();
      }
    });

    it("lee el token del reto o null si no existe", async () => {
      const withChallenge = setup({ [AUTH_COOKIE.mfa]: "mfa-token-1" });
      const without = setup();

      await expect(withChallenge.store.readMfaChallengeToken()).resolves.toBe(
        "mfa-token-1",
      );
      await expect(without.store.readMfaChallengeToken()).resolves.toBeNull();
    });
  });

  describe("sesión restringida", () => {
    it("guarda el token restringido y elimina el resto de cookies de sesión", async () => {
      const { jar, store } = setup({
        [AUTH_COOKIE.access]: "access-1",
        [AUTH_COOKIE.refresh]: "refresh-1",
        [AUTH_COOKIE.mfa]: "mfa",
      });

      await store.savePasswordChangeSession(aPasswordChangeSession());

      expect(jar.get(AUTH_COOKIE.passwordChange)).toBe("restricted-access-1");
      expect(jar.get(AUTH_COOKIE.access)).toBeUndefined();
      expect(jar.get(AUTH_COOKIE.refresh)).toBeUndefined();
      expect(jar.get(AUTH_COOKIE.mfa)).toBeUndefined();
    });

    it("no escribe una cookie de refresh para la sesión restringida", async () => {
      const { jar, store } = setup();

      await store.savePasswordChangeSession(aPasswordChangeSession());

      expect(jar.cookies.has(AUTH_COOKIE.refresh)).toBe(false);
    });

    it("lee el token restringido o null si no existe", async () => {
      const withToken = setup({ [AUTH_COOKIE.passwordChange]: "restricted" });
      const without = setup();

      await expect(withToken.store.readPasswordChangeToken()).resolves.toBe(
        "restricted",
      );
      await expect(without.store.readPasswordChangeToken()).resolves.toBeNull();
    });
  });

  describe("clear", () => {
    it("elimina las cinco cookies de sesión y conserva la del dispositivo", async () => {
      const { jar, store } = setup({
        [AUTH_COOKIE.access]: "a",
        [AUTH_COOKIE.refresh]: "r",
        [AUTH_COOKIE.active]: "x",
        [AUTH_COOKIE.passwordChange]: "p",
        [AUTH_COOKIE.mfa]: "m",
        [AUTH_COOKIE.device]: "device-id",
      });

      await store.clear();

      expect([...jar.deleted].sort()).toEqual([...SESSION_COOKIE_NAMES].sort());
      expect(jar.get(AUTH_COOKIE.device)).toBe("device-id");
    });
  });
});
