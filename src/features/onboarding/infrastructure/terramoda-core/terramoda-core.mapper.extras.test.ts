import { describe, expect, it } from "vitest";
import { aCompleteInput } from "../../test-support/fakes";
import {
  isDuplicateField,
  toCompletePayload,
  toCoreVerificationStatus,
  toOnboardingFields,
  toOnboardingStep,
} from "./terramoda-core.mapper";

describe("toOnboardingStep", () => {
  it.each([
    ["capture", "capture"],
    ["provide_missing_data", "additional-data"],
    ["login", "login"],
  ] as const)("traduce %s a %s", (core, expected) => {
    expect(toOnboardingStep(core)).toBe(expected);
  });
});

describe("toCoreVerificationStatus", () => {
  it.each([
    ["pending", "pending"],
    ["approved", "approved"],
    ["temporary-error", "temporary_error"],
    ["manual-review", "manual_review"],
  ] as const)("traduce %s a %s", (status, expected) => {
    expect(toCoreVerificationStatus(status)).toBe(expected);
  });
});

describe("toOnboardingFields", () => {
  it("traduce los nombres de Core a los del formulario", () => {
    expect(
      toOnboardingFields([
        "email",
        "rfc",
        "curp",
        "blood_type",
        "address.street",
        "address.exterior_number",
        "address.interior_number",
        "address.neighborhood",
        "address.postal_code",
        "address.municipality",
        "address.state",
        "password",
      ]),
    ).toEqual([
      "email",
      "rfc",
      "curp",
      "bloodType",
      "street",
      "exteriorNumber",
      "interiorNumber",
      "neighborhood",
      "postalCode",
      "municipality",
      "state",
      "password",
    ]);
  });

  it("ignora los campos que no conoce, incluidos nombres de prototipo", () => {
    expect(
      toOnboardingFields([
        "otro",
        "address",
        "__proto__",
        "constructor",
        "rfc",
      ]),
    ).toEqual(["rfc"]);
  });

  it("no repite campos", () => {
    expect(toOnboardingFields(["rfc", "rfc", "curp"])).toEqual(["rfc", "curp"]);
  });

  it("devuelve una lista vacía cuando no hay campos", () => {
    expect(toOnboardingFields([])).toEqual([]);
  });
});

describe("isDuplicateField", () => {
  it.each(["email", "rfc", "curp"])("reconoce %s", (value) => {
    expect(isDuplicateField(value)).toBe(true);
  });

  it.each([
    undefined,
    "",
    "password",
    "blood_type",
    "Email",
  ])("no reconoce %j", (value) => {
    expect(isDuplicateField(value)).toBe(false);
  });
});

describe("toCompletePayload", () => {
  it("arma el cuerpo de Core con nombres en snake_case y el token de la liga", () => {
    expect(toCompletePayload("demo-valid-001", aCompleteInput())).toEqual({
      token: "demo-valid-001",
      email: "maria@example.com",
      rfc: "LORM900101AB1",
      curp: "LORM900101MDFPZR09",
      blood_type: "O+",
      address: {
        street: "Av. Reforma",
        exterior_number: "100",
        neighborhood: "Juárez",
        postal_code: "06600",
        municipality: "Cuauhtémoc",
        state: "CDMX",
      },
      password: "Nueva-Clave#2026x",
    });
  });

  it("omite el número interior cuando no hay", () => {
    const payload = toCompletePayload("t", aCompleteInput());

    expect(payload.address).not.toHaveProperty("interior_number");
  });

  it("incluye el número interior cuando existe", () => {
    const base = aCompleteInput();
    const payload = toCompletePayload(
      "t",
      aCompleteInput({
        address: { ...base.data.address, interiorNumber: "4B" },
      }),
    );

    expect(payload.address).toHaveProperty("interior_number", "4B");
  });
});
