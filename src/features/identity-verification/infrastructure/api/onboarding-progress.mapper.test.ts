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
    401, 404, 410,
  ])("trata el %i como liga que ya no sirve", (status) => {
    expect(interpretProgressResponse(status, { error: "x" })).toEqual({
      kind: "gone",
    });
  });

  it.each([403, 500, 502, 503])("trata el %i como fallo pasajero", (status) => {
    expect(interpretProgressResponse(status, null)).toEqual({
      kind: "unavailable",
    });
  });
});
