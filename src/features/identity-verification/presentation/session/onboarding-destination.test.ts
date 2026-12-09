import { describe, expect, it } from "vitest";
import { aSession } from "../../test-support/fakes";
import { destinationFor } from "./onboarding-destination";

describe("destinationFor", () => {
  it.each([
    ["consent", "/onboarding/consent"],
    ["capture", "/onboarding/capture"],
    ["additional-data", "/onboarding/data"],
    ["login", "/login?notice=onboarding-completed"],
  ] as const)("el paso %s lleva a %s", (nextStep, path) => {
    expect(
      destinationFor({ kind: "valid", session: aSession({ nextStep }) }),
    ).toBe(path);
  });

  it("una liga vencida lleva a la pantalla de liga vencida", () => {
    expect(destinationFor({ kind: "expired" })).toBe(
      "/onboarding/expired-link",
    );
  });

  it.each([
    { kind: "not-found" },
    { kind: "no-link" },
  ] as const)("%j lleva a la pantalla de liga inválida", (state) => {
    expect(destinationFor(state)).toBe("/onboarding/invalid-link");
  });

  it("el estado de verificación no cambia el destino", () => {
    expect(
      destinationFor({
        kind: "valid",
        session: aSession({
          nextStep: "additional-data",
          verificationStatus: "manual-review",
        }),
      }),
    ).toBe("/onboarding/data");
  });
});
