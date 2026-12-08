import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAppOrigin } from "./app-origin.config";

describe("getAppOrigin", () => {
  beforeEach(() => {
    vi.stubEnv("ONBOARDING_APP_URL", "https://app.terramoda.co");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("devuelve el origen", () => {
    expect(getAppOrigin()).toBe("https://app.terramoda.co");
  });

  it("descarta la ruta y la barra final", () => {
    vi.stubEnv("ONBOARDING_APP_URL", "https://app.terramoda.co/onboarding/");

    expect(getAppOrigin()).toBe("https://app.terramoda.co");
  });

  it("permite http en loopback fuera de producción", () => {
    vi.stubEnv("ONBOARDING_APP_URL", "http://localhost:3000");

    expect(getAppOrigin()).toBe("http://localhost:3000");
  });

  it("rechaza http en loopback en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ONBOARDING_APP_URL", "http://localhost:3000");

    expect(() => getAppOrigin()).toThrow(/https/);
  });

  it.each([
    "http://app.terramoda.co",
    "http://localhost.evil.com:3000",
  ])("rechaza http hacia un host que no es loopback (%s)", (url) => {
    vi.stubEnv("ONBOARDING_APP_URL", url);

    expect(() => getAppOrigin()).toThrow(/https/);
  });

  it.each([
    ["vacía", ""],
    ["que no es una URL", "no-es-una-url"],
  ])("rechaza una variable %s", (_name, value) => {
    vi.stubEnv("ONBOARDING_APP_URL", value);

    expect(() => getAppOrigin()).toThrow();
  });

  it("falla cerrada cuando falta la variable", () => {
    vi.stubEnv("ONBOARDING_APP_URL", undefined);

    expect(() => getAppOrigin()).toThrow();
  });
});
