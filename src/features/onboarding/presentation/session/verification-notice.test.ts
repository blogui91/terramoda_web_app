import { describe, expect, it } from "vitest";
import { verificationNotice } from "./verification-notice";

describe("verificationNotice", () => {
  it.each([
    "pending",
    "approved",
  ] as const)("no muestra aviso cuando el estado es %s", (status) => {
    expect(verificationNotice(status)).toBeNull();
  });

  it("avisa de un problema temporal", () => {
    expect(verificationNotice("temporary-error")).toContain("temporal");
  });

  it("avisa que la verificación está en revisión", () => {
    expect(verificationNotice("manual-review")).toContain("revisión");
  });

  it.each([
    "temporary-error",
    "manual-review",
  ] as const)("en %s deja terminar el registro", (status) => {
    expect(verificationNotice(status)).toContain("terminar tu registro");
  });
});
