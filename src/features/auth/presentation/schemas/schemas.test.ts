import { describe, expect, it } from "vitest";
import { changePasswordInputSchema } from "./change-password.schema";
import { loginInputSchema } from "./login.schema";
import { mfaInputSchema } from "./mfa.schema";

describe("loginInputSchema", () => {
  const base = { password: "Terramoda-Dev#2026", portal: "employee" };

  it.each([
    ["5500000001", "+525500000001"],
    ["55 0000 0001", "+525500000001"],
    ["(55) 0000-0001", "+525500000001"],
    ["+52 55 0000 0001", "+525500000001"],
    ["525500000001", "+525500000001"],
    ["+525500000001", "+525500000001"],
  ])("normaliza el teléfono %j a %s", (input, expected) => {
    const parsed = loginInputSchema.parse({ ...base, phone: input });

    expect(parsed.phone).toBe(expected);
  });

  it.each([
    ["vacío", ""],
    ["muy corto", "55000"],
    ["muy largo", "55000000011234"],
    ["con letras", "55abc00001"],
    ["con prefijo de otro país", "+14155550123"],
    ["excede el máximo de caracteres", "5".repeat(33)],
  ])("rechaza un teléfono %s", (_name, phone) => {
    expect(loginInputSchema.safeParse({ ...base, phone }).success).toBe(false);
  });

  it("acepta solo los portales conocidos", () => {
    const valid = { ...base, phone: "5500000001" };

    expect(
      loginInputSchema.safeParse({ ...valid, portal: "admin" }).success,
    ).toBe(true);
    expect(
      loginInputSchema.safeParse({ ...valid, portal: "employee" }).success,
    ).toBe(true);
    expect(
      loginInputSchema.safeParse({ ...valid, portal: "root" }).success,
    ).toBe(false);
    expect(loginInputSchema.safeParse({ ...valid, portal: null }).success).toBe(
      false,
    );
  });

  it("rechaza una contraseña de más de 256 caracteres", () => {
    const result = loginInputSchema.safeParse({
      ...base,
      phone: "5500000001",
      password: "a".repeat(257),
    });

    expect(result.success).toBe(false);
  });

  it("rechaza valores que no son texto", () => {
    const result = loginInputSchema.safeParse({
      phone: null,
      password: null,
      portal: null,
    });

    expect(result.success).toBe(false);
  });
});

describe("mfaInputSchema", () => {
  it.each([
    ["123456", "123456"],
    ["123 456", "123456"],
    [" 123456 ", "123456"],
    ["A1B2-C3D4E5", "A1B2-C3D4E5"],
    ["a1b2-c3d4e5", "A1B2-C3D4E5"],
    ["a1b2 - c3d4e5", "A1B2-C3D4E5"],
  ])("normaliza %j a %s", (input, expected) => {
    expect(mfaInputSchema.parse({ code: input }).code).toBe(expected);
  });

  it.each([
    "",
    "12345",
    "1234567",
    "abcdef",
    "A1B2C3D4E5",
    "A1B2-C3D4E",
    "A1B2-C3D4E5F",
    "12-3456",
    "123456; DROP TABLE",
    "1".repeat(40),
  ])("rechaza el código %j", (code) => {
    expect(mfaInputSchema.safeParse({ code }).success).toBe(false);
  });

  it("rechaza un valor que no es texto", () => {
    expect(mfaInputSchema.safeParse({ code: null }).success).toBe(false);
  });
});

describe("changePasswordInputSchema", () => {
  const valid = {
    currentPassword: "Terramoda-Dev#2026",
    newPassword: "Nueva-Clave#2026x",
    confirmPassword: "Nueva-Clave#2026x",
  };

  function errorsFor(input: Partial<typeof valid>) {
    const result = changePasswordInputSchema.safeParse({ ...valid, ...input });

    if (result.success) return null;

    const fields: Record<string, string[]> = {};

    for (const issue of result.error.issues) {
      const key = String(issue.path[0]);

      fields[key] = [...(fields[key] ?? []), issue.message];
    }

    return fields;
  }

  it("acepta una contraseña que cumple la política", () => {
    expect(changePasswordInputSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["Corta#1a", "Al menos 12 caracteres."],
    ["sinmayuscula#2026", "Al menos una mayúscula."],
    ["SINMINUSCULA#2026", "Al menos una minúscula."],
    ["SinNumero-Segura", "Al menos un número."],
    ["SinSimbolo20261", "Al menos un símbolo."],
  ])("rechaza %j con el mensaje %j", (newPassword, message) => {
    const errors = errorsFor({ newPassword, confirmPassword: newPassword });

    expect(errors?.newPassword).toContain(message);
  });

  it("informa todos los requisitos incumplidos a la vez", () => {
    const errors = errorsFor({ newPassword: "abc", confirmPassword: "abc" });

    expect(errors?.newPassword).toEqual(
      expect.arrayContaining([
        "Al menos 12 caracteres.",
        "Al menos una mayúscula.",
        "Al menos un número.",
        "Al menos un símbolo.",
      ]),
    );
  });

  it("rechaza si la confirmación no coincide", () => {
    const errors = errorsFor({ confirmPassword: "Otra-Clave#2026x" });

    expect(errors?.confirmPassword).toContain("Las contraseñas no coinciden.");
  });

  it("rechaza si la nueva contraseña es igual a la actual", () => {
    const same = "Nueva-Clave#2026x";
    const errors = errorsFor({
      currentPassword: same,
      newPassword: same,
      confirmPassword: same,
    });

    expect(errors?.newPassword).toContain(
      "La nueva contraseña debe ser distinta de la actual.",
    );
  });

  it("exige la contraseña actual", () => {
    expect(errorsFor({ currentPassword: "" })?.currentPassword).toContain(
      "Ingresa tu contraseña actual.",
    );
  });

  it("rechaza contraseñas de más de 256 caracteres", () => {
    const long = `Aa1#${"x".repeat(260)}`;

    expect(
      errorsFor({ newPassword: long, confirmPassword: long }),
    ).not.toBeNull();
  });

  it("los mensajes de error nunca incluyen lo que escribió el usuario", () => {
    const secret = "MiClaveSecreta#1";
    const errors = errorsFor({
      newPassword: secret,
      confirmPassword: "otra",
      currentPassword: secret,
    });

    expect(JSON.stringify(errors)).not.toContain(secret);
  });
});
