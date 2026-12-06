import { z } from "zod";

const CODE_PATTERN = /^(\d{6}|[A-Z0-9]{4}-[A-Z0-9]{6})$/;

export const mfaInputSchema = z.object({
  code: z
    .string()
    .max(32)
    .transform((value) => value.replace(/\s/g, "").toUpperCase())
    .pipe(z.string().regex(CODE_PATTERN, "Código inválido")),
});
