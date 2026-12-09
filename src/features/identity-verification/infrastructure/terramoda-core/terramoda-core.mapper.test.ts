import { describe, expect, it } from "vitest";
import { toOnboardingSession } from "./terramoda-core.mapper";
import { sessionBodySchema } from "./terramoda-core.schemas";

const coreBody = {
  link_status: "valid",
  expires_at: "2026-12-10T00:00:00.000Z",
  employee: {
    full_name: "Beatriz Pinzón Solano",
    phone_masked: "+52******0001",
  },
  onboarding_status: "pending",
  next_step: "capture",
  verification_status: "pending",
  missing_fields: ["email", "rfc", "curp", "blood_type", "address"],
};

describe("sessionBodySchema", () => {
  it("acepta una respuesta real de Core y descarta lo que no usamos", () => {
    const parsed = sessionBodySchema.parse(coreBody);

    expect(parsed).toEqual({
      employee: { full_name: "Beatriz Pinzón Solano" },
      next_step: "capture",
      verification_status: "pending",
    });
    expect(JSON.stringify(parsed)).not.toContain("phone_masked");
    expect(JSON.stringify(parsed)).not.toContain("expires_at");
  });

  it.each([
    ["sin employee", { employee: undefined }],
    ["con employee vacío", { employee: {} }],
    ["con nombre null", { employee: { full_name: null } }],
  ])("acepta una respuesta %s", (_name, override) => {
    expect(
      sessionBodySchema.safeParse({ ...coreBody, ...override }).success,
    ).toBe(true);
  });

  it("rechaza un nombre vacío", () => {
    const result = sessionBodySchema.safeParse({
      ...coreBody,
      employee: { full_name: "" },
    });

    expect(result.success).toBe(false);
  });

  it.each([
    ["next_step desconocido", { next_step: "otro_paso" }],
    ["next_step ausente", { next_step: undefined }],
    ["verification_status desconocido", { verification_status: "otro" }],
    ["verification_status ausente", { verification_status: undefined }],
    ["next_step con otro formato", { next_step: "additional-data" }],
  ])("falla cerrada con %s", (_name, override) => {
    expect(
      sessionBodySchema.safeParse({ ...coreBody, ...override }).success,
    ).toBe(false);
  });
});

describe("toOnboardingSession", () => {
  const parse = (override: Record<string, unknown> = {}) =>
    toOnboardingSession(sessionBodySchema.parse({ ...coreBody, ...override }));

  it("traduce la respuesta de Core a nuestro dominio", () => {
    expect(parse()).toEqual({
      fullName: "Beatriz Pinzón Solano",
      organizationName: null,
      employeeNumber: null,
      nextStep: "capture",
      verificationStatus: "pending",
    });
  });

  it("incluye la organización y el número de empleado cuando Core los envía", () => {
    expect(
      parse({
        organization: { name: "Compañía SA de CV" },
        employee: {
          full_name: "Beatriz Pinzón Solano",
          employee_number: "00123",
        },
      }),
    ).toMatchObject({
      organizationName: "Compañía SA de CV",
      employeeNumber: "00123",
    });
  });

  it.each([
    ["sin organization", { organization: undefined }],
    ["con nombre null", { organization: { name: null } }],
    ["con organization vacía", { organization: {} }],
  ])("deja la organización en null %s", (_name, override) => {
    expect(parse(override).organizationName).toBeNull();
  });

  it.each([
    ["consent", "consent"],
    ["capture", "capture"],
    ["provide_missing_data", "additional-data"],
    ["login", "login"],
  ])("traduce el paso %s a %s", (coreStep, step) => {
    expect(parse({ next_step: coreStep }).nextStep).toBe(step);
  });

  it.each([
    ["pending", "pending"],
    ["approved", "approved"],
    ["temporary_error", "temporary-error"],
    ["manual_review", "manual-review"],
  ])("traduce el estado de verificación %s a %s", (coreStatus, status) => {
    expect(parse({ verification_status: coreStatus }).verificationStatus).toBe(
      status,
    );
  });

  it.each([
    ["sin employee", { employee: undefined }],
    ["con nombre null", { employee: { full_name: null } }],
    ["con employee sin nombre", { employee: {} }],
  ])("deja el nombre en null %s", (_name, override) => {
    expect(parse(override).fullName).toBeNull();
  });

  it("no filtra el teléfono ni la vigencia al dominio", () => {
    expect(JSON.stringify(parse())).not.toContain("0001");
    expect(Object.keys(parse()).sort()).toEqual([
      "employeeNumber",
      "fullName",
      "nextStep",
      "organizationName",
      "verificationStatus",
    ]);
  });
});
