import { describe, expect, it } from "vitest";
import { FakeCookieJar } from "../../test-support/fakes";
import { AUTH_COOKIE } from "./auth-cookies";
import { CookieDeviceStore } from "./cookies-device.store";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function setup(initial: Record<string, string> = {}) {
  const jar = new FakeCookieJar(initial);

  return { jar, store: new CookieDeviceStore(async () => jar) };
}

describe("CookieDeviceStore", () => {
  it("crea un UUID aleatorio y lo guarda por un año con atributos de seguridad", async () => {
    const { jar, store } = setup();

    const deviceId = await store.getOrCreateDeviceId();

    expect(deviceId).toMatch(UUID);
    expect(jar.get(AUTH_COOKIE.device)).toBe(deviceId);
    expect(jar.optionsOf(AUTH_COOKIE.device)).toMatchObject({
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  });

  it("reutiliza el identificador existente sin reescribir la cookie", async () => {
    const existing = "5f0c3a52-8d0e-4d1e-9a39-6a0c2f6f7b11";
    const { jar, store } = setup({ [AUTH_COOKIE.device]: existing });

    await expect(store.getOrCreateDeviceId()).resolves.toBe(existing);
    expect(jar.optionsOf(AUTH_COOKIE.device)).toBeUndefined();
  });

  it.each([
    "no-es-un-uuid",
    "",
    "5f0c3a52-8d0e-4d1e-9a39-6a0c2f6f7b1",
    "5f0c3a52-8d0e-4d1e-9a39-6a0c2f6f7b11-extra",
    "<script>alert(1)</script>",
  ])("reemplaza un valor manipulado %j por un UUID nuevo", async (tampered) => {
    const { jar, store } = setup({ [AUTH_COOKIE.device]: tampered });

    const deviceId = await store.getOrCreateDeviceId();

    expect(deviceId).toMatch(UUID);
    expect(deviceId).not.toBe(tampered);
    expect(jar.get(AUTH_COOKIE.device)).toBe(deviceId);
  });

  it("genera identificadores distintos para navegadores distintos", async () => {
    const a = await setup().store.getOrCreateDeviceId();
    const b = await setup().store.getOrCreateDeviceId();

    expect(a).not.toBe(b);
  });
});
