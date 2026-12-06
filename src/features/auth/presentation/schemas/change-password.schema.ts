import { z } from "zod";

export const changePasswordInputSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Ingresa tu contraseña actual.")
      .max(256),
    newPassword: z
      .string()
      .max(256)
      .min(12, "Al menos 12 caracteres.")
      .regex(/[A-Z]/, "Al menos una mayúscula.")
      .regex(/[a-z]/, "Al menos una minúscula.")
      .regex(/\d/, "Al menos un número.")
      .regex(/[^A-Za-z0-9]/, "Al menos un símbolo."),
    confirmPassword: z.string().max(256),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "La nueva contraseña debe ser distinta de la actual.",
  });
