import { z } from "zod";

// Campos HIPOTÉTICOS (el escenario real aún no los define). Para cambiarlos:
// este archivo, el arreglo de campos en additional-data-form.tsx y
// completeOnboarding() + FORM_FIELD_BY_CORE_NAME en server/core.ts.
// Se valida en el navegador (buen mensaje), en la server action y en Core.

export const BLOOD_TYPES = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

const required = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Ingresa ${label}.`)
    .max(max, `Máximo ${max} caracteres.`);

export const additionalDataSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Ingresa un correo válido."),
    rfc: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/, "Ingresa un RFC válido."),
    curp: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/,
        "Ingresa una CURP válida (18 caracteres).",
      ),
    bloodType: z.enum(BLOOD_TYPES, "Selecciona un tipo de sangre."),
    street: required("la calle", 120),
    exteriorNumber: required("el número exterior", 20),
    interiorNumber: z.string().trim().max(20, "Máximo 20 caracteres."),
    neighborhood: required("la colonia", 80),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{5}$/, "Ingresa 5 dígitos."),
    municipality: required("el municipio", 80),
    state: required("el estado", 60),
    // Misma política que el cambio de contraseña de auth.
    password: z
      .string()
      .min(12, "Al menos 12 caracteres.")
      .max(256)
      .regex(/[A-Z]/, "Al menos una mayúscula.")
      .regex(/[a-z]/, "Al menos una minúscula.")
      .regex(/\d/, "Al menos un número.")
      .regex(/[^A-Za-z0-9]/, "Al menos un símbolo."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });

export type AdditionalDataInput = z.input<typeof additionalDataSchema>;
export type AdditionalDataValues = z.output<typeof additionalDataSchema>;
export type AdditionalDataField = keyof AdditionalDataInput;
