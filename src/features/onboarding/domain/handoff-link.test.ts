import { describe, expect, it } from "vitest";
import { buildHandoffLink } from "./handoff-link";
import { MAX_LINK_TOKEN_LENGTH } from "./link-token";

const ORIGIN = "https://app.terramoda.co";

describe("buildHandoffLink", () => {
  it("arma la liga con el origen y el token", () => {
    expect(buildHandoffLink(ORIGIN, "demo-valid-001")).toBe(
      "https://app.terramoda.co/onboarding/demo-valid-001",
    );
  });

  it("codifica el token para que no pueda cambiar la ruta", () => {
    expect(buildHandoffLink(ORIGIN, "../admin?x=1")).toBe(
      "https://app.terramoda.co/onboarding/..%2Fadmin%3Fx%3D1",
    );
  });

  it("ignora una ruta en el origen configurado", () => {
    expect(buildHandoffLink("https://app.terramoda.co/otra/ruta", "abc")).toBe(
      "https://app.terramoda.co/onboarding/abc",
    );
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
    ["demasiado largo", "a".repeat(MAX_LINK_TOKEN_LENGTH + 1)],
  ])("devuelve null si el token está %s", (_name, token) => {
    expect(buildHandoffLink(ORIGIN, token)).toBeNull();
  });
});
