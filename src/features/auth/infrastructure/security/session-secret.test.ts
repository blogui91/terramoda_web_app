import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessionSecret } from "./session-secret";

const VALID_SECRET = "a".repeat(43);
const SHORT_SECRET = "a".repeat(42);

describe("getSessionSecret", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    [
      "devuelve el secreto cuando está presente y es válido",
      VALID_SECRET,
      VALID_SECRET,
    ],
    [
      "lanza error cuando AUTH_SESSION_SECRET está ausente",
      undefined,
      undefined,
    ],
    [
      "lanza error cuando AUTH_SESSION_SECRET es demasiado corto",
      SHORT_SECRET,
      undefined,
    ],
  ])("%s", (_desc, envValue, expected) => {
    if (envValue !== undefined) {
      vi.stubEnv("AUTH_SESSION_SECRET", envValue);
    }

    if (expected !== undefined) {
      expect(getSessionSecret()).toBe(expected);
    } else {
      expect(() => getSessionSecret()).toThrow();
    }
  });
});
