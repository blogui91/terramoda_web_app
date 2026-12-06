import { z } from "zod";
import { ROLES } from "../../domain/role";

const phoneSchema = z
  .string()
  .max(32)
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(z.string().regex(/^(52)?\d{10}$/, "Teléfono inválido"))
  .transform((digits) => `+52${digits.slice(-10)}`);

export const loginInputSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(12).max(256),
  portal: z.enum(ROLES),
});

export type LoginInput = z.infer<typeof loginInputSchema>;
