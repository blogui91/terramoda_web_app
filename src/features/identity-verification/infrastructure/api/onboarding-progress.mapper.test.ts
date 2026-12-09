import { describe, expect, it } from "vitest";
import { interpretProgressResponse } from "./onboarding-progress.mapper";

describe("interpretProgressResponse", () => {
  it("devuelve el avance cuando el cuerpo es válido", () => {
    expect(
      interpretProgressResponse(200, {
        nextStep: "additional-data",
        verificationStatus: "approved",
      }),
    ).toEqual({
      kind: "progress",
      progress: { nextStep: "additional-data", verificationStatus: "approved" },
    });
  });

  it("acepta el paso de consentimiento", () => {
    expect(
      interpretProgressResponse(200, {
        nextStep: "consent",
        verificationStatus: "pending",
      }),
    ).toEqual({
      kind: "progress",
      progress: { nextStep: "consent", verificationStatus: "pending" },
    });
  });

  it("descarta campos de más (no deja pasar datos personales)", () => {
    expect(
      interpretProgressResponse(200, {
        nextStep: "capture",
        verificationStatus: "pending",
        fullName: "María",
      }),
    ).toEqual({
      kind: "progress",
      progress: { nextStep: "capture", verificationStatus: "pending" },
    });
  });

  it.each([
    [
      "un paso desconocido",
      { nextStep: "otro", verificationStatus: "pending" },
    ],
    ["un estado desconocido", { nextStep: "capture", verificationStatus: "x" }],
    ["un cuerpo incompleto", { nextStep: "capture" }],
    ["un cuerpo que no es objeto", "hola"],
    ["sin cuerpo", null],
  ])("trata %s como fallo pasajero", (_name, body) => {
    expect(interpretProgressResponse(200, body)).toEqual({
      kind: "unavailable",
    });
  });

  it.each([
    [401, "no-link"],
    [404, "not-found"],
    [410, "expired"],
  ])("trata el %i con error %s como liga que ya no sirve", (status, error) => {
    expect(interpretProgressResponse(status, { error })).toEqual({
      kind: "gone",
    });
  });

  it.each([
    ["un 404 sin cuerpo (la ruta no existe)", 404, null],
    ["un 404 con HTML de otro servidor", 404, "<html>Not found</html>"],
    ["un 404 con otro error", 404, { error: "expired" }],
    ["un 401 con otro error", 401, { error: "forbidden" }],
    ["un 410 sin error", 410, {}],
  ])("trata %s como fallo pasajero, no como liga perdida", (_name, status, body) => {
    expect(interpretProgressResponse(status, body)).toEqual({
      kind: "unavailable",
    });
  });

  it.each([403, 500, 502, 503])("trata el %i como fallo pasajero", (status) => {
    expect(interpretProgressResponse(status, null)).toEqual({
      kind: "unavailable",
    });
  });
});
