import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTerramodaCoreConfig } from "./terramoda-core.config";

const LOOPBACK_URLS = [
  "http://localhost:4020",
  "http://127.0.0.1:4020",
  "http://[::1]:4020",
];

describe("getTerramodaCoreConfig", () => {
  beforeEach(() => {
    vi.stubEnv("TERRAMODA_CORE_URL", "https://core.example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("devuelve la URL base", () => {
    expect(getTerramodaCoreConfig()).toEqual({
      baseUrl: "https://core.example.com",
    });
  });

  it("quita la barra final", () => {
    vi.stubEnv("TERRAMODA_CORE_URL", "https://core.example.com/");

    expect(getTerramodaCoreConfig().baseUrl).toBe("https://core.example.com");
  });

  it("permite https en producción", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(getTerramodaCoreConfig().baseUrl).toBe("https://core.example.com");
  });

  it.each(
    LOOPBACK_URLS,
  )("permite http en loopback fuera de producción (%s)", (url) => {
    vi.stubEnv("TERRAMODA_CORE_URL", url);

    expect(getTerramodaCoreConfig().baseUrl).toBe(url);
  });

  it.each(
    LOOPBACK_URLS,
  )("rechaza http en loopback en producción (%s)", (url) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TERRAMODA_CORE_URL", url);

    expect(() => getTerramodaCoreConfig()).toThrow(/https/);
  });

  it.each([
    "http://core.example.com",
    "http://127.0.0.1.evil.com",
    "http://localhost.evil.com:4020",
  ])("rechaza http hacia un host que no es loopback (%s)", (url) => {
    vi.stubEnv("TERRAMODA_CORE_URL", url);

    expect(() => getTerramodaCoreConfig()).toThrow(/https/);
  });

  it.each([
    ["vacía", ""],
    ["que no es una URL", "no-es-una-url"],
    ["con otro protocolo", "ftp://core.example.com"],
  ])("rechaza una variable %s", (_name, value) => {
    vi.stubEnv("TERRAMODA_CORE_URL", value);

    expect(() => getTerramodaCoreConfig()).toThrow();
  });

  it("falla cerrada cuando falta la variable", () => {
    vi.stubEnv("TERRAMODA_CORE_URL", undefined);

    expect(() => getTerramodaCoreConfig()).toThrow();
  });
});
