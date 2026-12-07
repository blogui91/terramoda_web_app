import { z } from "zod";
import { BLOOD_TYPES } from "../../domain/additional-data";

// Validación para dar buen mensaje al empleado; Core vuelve a validar y es quien decide.
// Estos campos son hipotéticos (ver domain/additional-data.ts).

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
const CURP = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;
const POSTAL_CODE = /^\d{5}$/;

const required = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Ingresa ${label}.`)
    .max(max, `Máximo ${max} caracteres.`);

// Misma política que el cambio de contraseña de auth (12+, mayúscula, minúscula, número, símbolo).
const password = z
  .string()
  .max(256)
  .min(12, "Al menos 12 caracteres.")
  .regex(/[A-Z]/, "Al menos una mayúscula.")
  .regex(/[a-z]/, "Al menos una minúscula.")
  .regex(/\d/, "Al menos un número.")
  .regex(/[^A-Za-z0-9]/, "Al menos un símbolo.");

export const additionalDataInputSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Máximo 254 caracteres.")
      .regex(EMAIL, "Ingresa un correo válido."),
    rfc: z
      .string()
      .trim()
      .toUpperCase()
      .regex(RFC, "Ingresa un RFC válido (12 o 13 caracteres)."),
    curp: z
      .string()
      .trim()
      .toUpperCase()
      .regex(CURP, "Ingresa una CURP válida (18 caracteres)."),
    bloodType: z.enum(BLOOD_TYPES, "Selecciona un tipo de sangre."),
    street: required("la calle", 120),
    exteriorNumber: required("el número exterior", 20),
    interiorNumber: z.string().trim().max(20, "Máximo 20 caracteres."),
    neighborhood: required("la colonia", 80),
    postalCode: z
      .string()
      .trim()
      .regex(POSTAL_CODE, "Ingresa un código postal de 5 dígitos."),
    municipality: required("el municipio", 80),
    state: required("el estado", 60),
    password,
    confirmPassword: z.string().max(256),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });
