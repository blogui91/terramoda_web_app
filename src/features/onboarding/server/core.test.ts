import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  completeOnboarding,
  finishCapture,
  formFieldsFromProblem,
  getSession,
  onboardingLink,
  startCapture,
} from "./core";

// Respuesta simulada de Core.
function reply(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("TERRAMODA_CORE_URL", "http://core.test/");
  vi.stubEnv("ONBOARDING_APP_URL", "https://app.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getSession", () => {
  it("traduce la respuesta de Core a los nombres de la app", async () => {
    const fetchMock = reply(200, {
      employee: { full_name: "María", employee_number: "00123" },
      organization: { name: "Compañía SA" },
      next_step: "consent",
      verification_status: "pending",
    });

    vi.stubGlobal("fetch", fetchMock);

    expect(await getSession("tok/en")).toEqual({
      ok: true,
      data: {
        fullName: "María",
        employeeNumber: "00123",
        organizationName: "Compañía SA",
        nextStep: "consent",
        verificationStatus: "pending",
      },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://core.test/api/v1/onboarding/session/tok%2Fen",
    );
  });

  it("acepta una respuesta sin organización ni número de empleado", async () => {
    vi.stubGlobal(
      "fetch",
      reply(200, { next_step: "capture", verification_status: "pending" }),
    );

    const result = await getSession("t");

    expect(result).toMatchObject({
      ok: true,
      data: { organizationName: null, employeeNumber: null, fullName: null },
    });
  });

  it("devuelve el status cuando Core dice 404 o 410", async () => {
    vi.stubGlobal("fetch", reply(404, {}));
    expect(await getSession("t")).toMatchObject({ ok: false, status: 404 });

    vi.stubGlobal("fetch", reply(410, {}));
    expect(await getSession("t")).toMatchObject({ ok: false, status: 410 });
  });

  it("usa status 0 si Core no responde", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("caído")));

    expect(await getSession("t")).toMatchObject({ ok: false, status: 0 });
  });

  it("usa status 0 si Core responde algo con otra forma", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", reply(200, { next_step: "inventado" }));

    expect(await getSession("t")).toMatchObject({ ok: false, status: 0 });
  });
});

describe("startCapture", () => {
  it("entiende snake_case (simulador)", async () => {
    vi.stubGlobal(
      "fetch",
      reply(200, { interview_id: "i1", sdk_session_token: "sdk1" }),
    );

    expect(await startCapture("t")).toEqual({
      ok: true,
      data: { interviewId: "i1", sdkToken: "sdk1" },
    });
  });

  it("entiende camelCase (Core real)", async () => {
    vi.stubGlobal("fetch", reply(200, { interviewId: "i2", token: "sdk2" }));

    expect(await startCapture("t")).toEqual({
      ok: true,
      data: { interviewId: "i2", sdkToken: "sdk2" },
    });
  });

  it("manda el token y la liga de regreso a Core", async () => {
    const fetchMock = reply(200, { interview_id: "i", sdk_session_token: "s" });

    vi.stubGlobal("fetch", fetchMock);
    await startCapture("abc");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;

    expect(JSON.parse(String(init.body))).toEqual({
      token: "abc",
      redirect_url: "https://app.test/onboarding/abc",
    });
  });
});

describe("finishCapture", () => {
  it("manda el interview_id y devuelve el siguiente paso", async () => {
    const fetchMock = reply(200, { next_step: "provide_missing_data" });

    vi.stubGlobal("fetch", fetchMock);

    expect(await finishCapture("t", "i1")).toEqual({
      ok: true,
      data: { next_step: "provide_missing_data" },
    });
    expect(
      JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body)),
    ).toEqual({ token: "t", interview_id: "i1" });
  });
});

describe("completeOnboarding", () => {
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

  it("traduce el formulario a los nombres de Core y omite el interior vacío", async () => {
    const fetchMock = reply(201, { user_id: "u1" });

    vi.stubGlobal("fetch", fetchMock);
    await completeOnboarding("tok", values);

    const body = JSON.parse(
      String((fetchMock.mock.calls[0]?.[1] as RequestInit).body),
    );

    expect(body).toMatchObject({
      token: "tok",
      blood_type: "O+",
      address: { exterior_number: "100", postal_code: "06600" },
      password: "Nueva-Clave#2026x",
    });
    expect(body.address).not.toHaveProperty("interior_number");
    expect(body).not.toHaveProperty("confirmPassword");
  });

  it("devuelve el detalle de un 409 por dato duplicado", async () => {
    vi.stubGlobal("fetch", reply(409, { field: "email" }));

    expect(await completeOnboarding("t", values)).toEqual({
      ok: false,
      status: 409,
      problem: { field: "email" },
    });
  });
});

describe("formFieldsFromProblem", () => {
  it("convierte nombres de Core a campos del formulario", () => {
    expect(
      formFieldsFromProblem({
        missing_fields: ["blood_type", "address.postal_code"],
        invalid_fields: ["curp"],
        field: "email",
      }).sort(),
    ).toEqual(["bloodType", "curp", "email", "postalCode"]);
  });

  it("ignora nombres desconocidos", () => {
    expect(formFieldsFromProblem({ field: "__proto__" })).toEqual([]);
  });
});

describe("onboardingLink", () => {
  it("arma la liga con el origen configurado y codifica el token", () => {
    expect(onboardingLink("a/b?c")).toBe(
      "https://app.test/onboarding/a%2Fb%3Fc",
    );
  });
});
