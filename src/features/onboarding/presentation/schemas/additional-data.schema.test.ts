import { describe, expect, it } from "vitest";
import { additionalDataInputSchema } from "./additional-data.schema";

const valid = {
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
};

function errorsFor(override: Record<string, string>) {
  const result = additionalDataInputSchema.safeParse({ ...valid, ...override });

  if (result.success) return {};

  return Object.fromEntries(
    result.error.issues.map((i) => [i.path[0], i.message]),
  );
}

describe("additionalDataInputSchema", () => {
  it("acepta datos válidos", () => {
    expect(additionalDataInputSchema.safeParse(valid).success).toBe(true);
  });

  it("normaliza: correo en minúsculas, RFC y CURP en mayúsculas, espacios recortados", () => {
    const result = additionalDataInputSchema.parse({
      ...valid,
      email: "  Maria@Example.COM ",
      rfc: " lorm900101ab1 ",
      curp: " lorm900101mdfpzr09 ",
      street: "  Av. Reforma  ",
    });

    expect(result.email).toBe("maria@example.com");
    expect(result.rfc).toBe("LORM900101AB1");
    expect(result.curp).toBe("LORM900101MDFPZR09");
    expect(result.street).toBe("Av. Reforma");
  });

  it("acepta un RFC de persona moral (12 caracteres)", () => {
    expect(errorsFor({ rfc: "ABC900101AB1" })).toEqual({});
  });

  it("acepta un número interior vacío", () => {
    expect(errorsFor({ interiorNumber: "" })).toEqual({});
  });

  it.each([
    ["email", "sin-arroba"],
    ["email", "a@b"],
    ["email", "a b@c.com"],
    ["rfc", "ABC"],
    ["rfc", "LORM900101AB12"],
    ["rfc", "1ORM900101AB1"],
    ["curp", "LORM900101MDFPZR0"],
    ["curp", "LORM900101XDFPZR09"],
    ["bloodType", "Z+"],
    ["bloodType", ""],
    ["postalCode", "0660"],
    ["postalCode", "066001"],
    ["postalCode", "0660a"],
    ["street", "   "],
    ["exteriorNumber", ""],
    ["neighborhood", ""],
    ["municipality", ""],
    ["state", ""],
  ])("rechaza %s con el valor %j", (field, value) => {
    expect(errorsFor({ [field]: value })).toHaveProperty(field);
  });

  it.each([
    ["email", `${"a".repeat(250)}@b.co`],
    ["street", "a".repeat(121)],
    ["exteriorNumber", "1".repeat(21)],
    ["interiorNumber", "1".repeat(21)],
    ["neighborhood", "a".repeat(81)],
    ["municipality", "a".repeat(81)],
    ["state", "a".repeat(61)],
  ])("rechaza %s demasiado largo", (field, value) => {
    expect(errorsFor({ [field]: value })).toHaveProperty(field);
  });

  describe("contraseña", () => {
    it.each([
      ["corta", "Aa1!aaaaaaa"],
      ["sin mayúscula", "nueva-clave#2026x"],
      ["sin minúscula", "NUEVA-CLAVE#2026X"],
      ["sin número", "Nueva-Clave#abcdx"],
      ["sin símbolo", "NuevaClave2026xx"],
      ["demasiado larga", `Aa1!${"a".repeat(260)}`],
    ])("rechaza una contraseña %s", (_name, password) => {
      expect(errorsFor({ password, confirmPassword: password })).toHaveProperty(
        "password",
      );
    });

    it("rechaza una confirmación distinta, con el error en confirmPassword", () => {
      expect(errorsFor({ confirmPassword: "Otra-Clave#2026x" })).toEqual({
        confirmPassword: "Las contraseñas no coinciden.",
      });
    });

    it("no recorta los espacios de la contraseña", () => {
      const result = additionalDataInputSchema.parse({
        ...valid,
        password: " Nueva-Clave#2026x ",
        confirmPassword: " Nueva-Clave#2026x ",
      });

      expect(result.password).toBe(" Nueva-Clave#2026x ");
    });
  });
});
