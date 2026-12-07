import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEcomodaConfig } from "./ecomoda.config";

function stubEnv(overrides: Record<string, string> = {}) {
  const env = {
    AUTH_SERVICE_URL: "https://ecomoda.example.com",
    AUTH_ECOMODA_SPOKE_CODE: "terramoda",
    AUTH_ECOMODA_ISSUER: "https://ecomoda.example.com",
    AUTH_ECOMODA_AUDIENCE: "terramoda-core-api",
    ...overrides,
  };

  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
}

describe("getEcomodaConfig", () => {
  beforeEach(() => stubEnv());

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("deriva las URLs y los emisores aceptados", () => {
    expect(getEcomodaConfig()).toEqual({
      baseUrl: "https://ecomoda.example.com",
      spokeCode: "terramoda",
      issuers: [
        "https://ecomoda.example.com",
        "https://ecomoda.example.com/spokes/terramoda",
      ],
      audience: "terramoda-core-api",
      jwksUrl: "https://ecomoda.example.com/.well-known/jwks.json",
    });
  });

  it("quita la barra final de las URLs", () => {
    stubEnv({
      AUTH_SERVICE_URL: "https://ecomoda.example.com/",
      AUTH_ECOMODA_ISSUER: "https://ecomoda.example.com/",
    });

    const config = getEcomodaConfig();

    expect(config.baseUrl).toBe("https://ecomoda.example.com");
    expect(config.issuers[0]).toBe("https://ecomoda.example.com");
  });

  it("permite http en loopback fuera de producción", () => {
    stubEnv({
      AUTH_SERVICE_URL: "http://127.0.0.1:4010",
      AUTH_ECOMODA_ISSUER: "http://127.0.0.1:4010",
    });

    expect(getEcomodaConfig().baseUrl).toBe("http://127.0.0.1:4010");
  });

  it("rechaza http hacia un host que no es loopback", () => {
    stubEnv({ AUTH_SERVICE_URL: "http://ecomoda.example.com" });

    expect(() => getEcomodaConfig()).toThrow();
  });

  it("rechaza http incluso en loopback cuando es producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubEnv({
      AUTH_SERVICE_URL: "http://127.0.0.1:4010",
      AUTH_ECOMODA_ISSUER: "http://127.0.0.1:4010",
    });

    expect(() => getEcomodaConfig()).toThrow();
  });

  it("rechaza un emisor sin https", () => {
    stubEnv({ AUTH_ECOMODA_ISSUER: "http://ecomoda.example.com" });

    expect(() => getEcomodaConfig()).toThrow();
  });

  it.each([
    "Terramoda",
    "terra moda",
    "../admin",
    "terramoda/../x",
    "",
  ])("rechaza el código de spoke inválido %j", (spokeCode) => {
    stubEnv({ AUTH_ECOMODA_SPOKE_CODE: spokeCode });

    expect(() => getEcomodaConfig()).toThrow();
  });

  it("falla si falta una variable de entorno", () => {
    vi.stubEnv("AUTH_ECOMODA_AUDIENCE", "");

    expect(() => getEcomodaConfig()).toThrow();
  });
});
