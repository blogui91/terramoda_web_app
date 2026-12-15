import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getCaptureProvider,
  getSessionTokenOverride,
  isFakeCaptureEnabled,
} from "./capture-provider.config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getCaptureProvider", () => {
  it("usa incode cuando no se configura nada", () => {
    vi.stubEnv("IDENTITY_PROVIDER", undefined);

    expect(getCaptureProvider()).toBe("incode");
  });

  it("trata una variable vacía como no configurada", () => {
    vi.stubEnv("IDENTITY_PROVIDER", "");

    expect(getCaptureProvider()).toBe("incode");
  });

  it("acepta fake fuera de producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("IDENTITY_PROVIDER", "fake");

    expect(getCaptureProvider()).toBe("fake");
  });

  it("acepta incode en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("IDENTITY_PROVIDER", "incode");

    expect(getCaptureProvider()).toBe("incode");
  });

  it("falla en voz alta si fake está configurado en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("IDENTITY_PROVIDER", "fake");

    expect(() => getCaptureProvider()).toThrow(/producción/);
  });

  it.each([
    "FAKE",
    "otro",
    "true",
  ])("rechaza el valor desconocido %j", (value) => {
    vi.stubEnv("IDENTITY_PROVIDER", value);

    expect(() => getCaptureProvider()).toThrow();
  });
});

describe("isFakeCaptureEnabled", () => {
  it.each([
    ["development", "fake", true],
    ["test", "fake", true],
    ["development", "incode", false],
    ["development", "", false],
    ["production", "fake", false],
    ["production", "incode", false],
  ])("con NODE_ENV=%s e IDENTITY_PROVIDER=%j devuelve %s", (env, provider, expected) => {
    vi.stubEnv("NODE_ENV", env);
    vi.stubEnv("IDENTITY_PROVIDER", provider);

    expect(isFakeCaptureEnabled()).toBe(expected);
  });

  it("nunca lanza, ni siquiera con un valor inválido", () => {
    vi.stubEnv("IDENTITY_PROVIDER", "basura");

    expect(isFakeCaptureEnabled()).toBe(false);
  });
});

describe("getSessionTokenOverride", () => {
  it("devuelve el token recortado fuera de producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("INCODE_SESSION_TOKEN", "  abc  ");

    expect(getSessionTokenOverride()).toBe("abc");
  });

  it.each([undefined, "", "   "])("ignora el valor %j", (value) => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("INCODE_SESSION_TOKEN", value);

    expect(getSessionTokenOverride()).toBeUndefined();
  });

  it("nunca se usa en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("INCODE_SESSION_TOKEN", "abc");

    expect(getSessionTokenOverride()).toBeUndefined();
  });
});
