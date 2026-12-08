import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  buildCompletePayload,
  formFieldsFromProblem,
  getSession,
  startCapture,
} from "./onboarding.service";

const values = {
  email: "maria@example.com",
  rfc: "LORM900101AB1",
  curp: "LORM900101MDFPZR09",
  bloodType: "O+",
  street: "Av. Reforma",
  exteriorNumber: "100",
  interiorNumber: "",
  neighborhood: "Juárez",
  postalCode: "06600",
  municipality: "Cuauhtémoc",
  state: "CDMX",
  password: "Nueva-Clave#2026x",
  confirmPassword: "Nueva-Clave#2026x",
} as const;

afterEach(() => vi.unstubAllGlobals());

describe("buildCompletePayload", () => {
  it("traduce el formulario a los nombres del backend y agrega el token", () => {
    expect(buildCompletePayload("tok", values)).toMatchObject({
      token: "tok",
      blood_type: "O+",
      address: { exterior_number: "100", postal_code: "06600" },
      password: "Nueva-Clave#2026x",
    });
  });

  it("omite el número interior cuando está vacío", () => {
    expect(buildCompletePayload("tok", values).address).not.toHaveProperty(
      "interior_number",
    );
  });
});

describe("formFieldsFromProblem", () => {
  it("convierte los nombres del backend a los del formulario, sin repetir", () => {
    expect(
      formFieldsFromProblem({
        missing_fields: ["blood_type", "address.postal_code"],
        invalid_fields: ["rfc"],
        field: "rfc",
      }),
    ).toEqual(["bloodType", "postalCode", "rfc"]);
  });

  it("ignora nombres desconocidos, incluidos los de prototipo", () => {
    expect(
      formFieldsFromProblem({ invalid_fields: ["otro", "__proto__"] }),
    ).toEqual([]);
  });
});

describe("startCapture", () => {
  it("manda el token y el redirectUrl al iniciar la sesión de Incode", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ interview_id: "i-1", sdk_session_token: "sdk" }),
          { status: 200 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);
    await startCapture("tok", "https://app.terramoda.co/onboarding/tok");

    const [url, init] = fetchMock.mock.calls[0] ?? [];

    expect(url).toBe("/api/core/biometrics/start-session");
    expect(JSON.parse(init.body)).toEqual({
      token: "tok",
      redirect_url: "https://app.terramoda.co/onboarding/tok",
    });
  });
});

describe("getSession", () => {
  it("codifica el token en la ruta para que no pueda cambiarla", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ next_step: "capture" }), { status: 200 }),
      );

    vi.stubGlobal("fetch", fetchMock);
    await getSession("../../admin");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/core/onboarding/session/..%2F..%2Fadmin",
    );
  });

  it("lanza ApiError con el código y el detalle cuando el backend responde error", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ field: "rfc" }), { status: 409 }),
        ),
    );

    const error = await getSession("t").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, problem: { field: "rfc" } });
  });

  it("lanza ApiError aunque el cuerpo del error no sea JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })),
    );

    await expect(getSession("t")).rejects.toMatchObject({ status: 502 });
  });
});
