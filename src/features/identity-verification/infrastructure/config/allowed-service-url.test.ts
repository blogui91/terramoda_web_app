import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedServiceUrl } from "./allowed-service-url";

describe("isAllowedServiceUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["https://example.com", true],
    ["https://localhost:8080", true],
    ["https://127.0.0.1:3000", true],
    ["https://[::1]:4000", true],
  ])("si url.protocol === 'https:' → devuelve true (%s)", (url, expected) => {
    expect(isAllowedServiceUrl(url)).toBe(expected);
  });

  it.each([
    ["http://localhost:8080", true, "development"],
    ["http://127.0.0.1:3000", true, "development"],
    ["http://[::1]:4000", true, "development"],
    ["http://localhost:8080", false, "production"],
    ["http://127.0.0.1:3000", false, "production"],
    ["http://[::1]:4000", false, "production"],
    ["http://example.com", false, "development"],
    ["http://example.com:8080", false, "development"],
    ["http://example.com", false, "production"],
  ])("camino principal → devuelve %s (%s)", (url, expected, env) => {
    vi.stubEnv("NODE_ENV", env);
    expect(isAllowedServiceUrl(url)).toBe(expected);
  });

  it("devuelve error cuando la URL no es válida", () => {
    expect(() => isAllowedServiceUrl("not-a-url")).toThrow();
  });
});
