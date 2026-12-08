import { describe, expect, it } from "vitest";
import { isPlausibleLinkToken, MAX_LINK_TOKEN_LENGTH } from "./link-token";

describe("isPlausibleLinkToken", () => {
  it.each([
    "demo-valid-001",
    "a",
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.firma-de-ejemplo",
    "a".repeat(MAX_LINK_TOKEN_LENGTH),
  ])("acepta un token con forma razonable (%#)", (token) => {
    expect(isPlausibleLinkToken(token)).toBe(true);
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
    ["solo saltos de línea", "\n\t"],
    ["demasiado largo", "a".repeat(MAX_LINK_TOKEN_LENGTH + 1)],
  ])("rechaza un token %s", (_name, token) => {
    expect(isPlausibleLinkToken(token)).toBe(false);
  });
});
