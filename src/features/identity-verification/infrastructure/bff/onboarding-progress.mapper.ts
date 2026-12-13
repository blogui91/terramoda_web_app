import { z } from "zod";
import type { ProgressReadResult } from "../../application/dto/onboarding-progress";

const bodySchema = z.object({
  nextStep: z.enum(["consent", "capture", "additional-data", "login"]),
  verificationStatus: z.enum([
    "pending",
    "approved",
    "temporary-error",
    "manual-review",
  ]),
});

// Lo que /api/onboarding/state responde cuando la liga ya no sirve: esperar más no
// ayuda. Se exige el cuerpo de error propio de la ruta, no solo el código HTTP: si la
// ruta no existe (404 del servidor) o la responde otro servicio, eso NO es "liga
// inexistente"; tratarlo así mandaría al empleado a /onboarding en bucle.
const GONE_ERROR_BY_STATUS = new Map<number, string>([
  [401, "no-link"],
  [404, "not-found"],
  [410, "expired"],
]);

const errorBodySchema = z.object({ error: z.string() });

// Traduce la respuesta de /api/onboarding/state. No confía en la forma del cuerpo:
// lo que no encaja se trata como fallo pasajero.
export function interpretProgressResponse(
  status: number,
  body: unknown,
): ProgressReadResult {
  if (status === 200) {
    const parsed = bodySchema.safeParse(body);

    return parsed.success
      ? { kind: "progress", progress: parsed.data }
      : { kind: "unavailable" };
  }

  const expected = GONE_ERROR_BY_STATUS.get(status);
  const error = errorBodySchema.safeParse(body);

  return expected !== undefined &&
    error.success &&
    error.data.error === expected
    ? { kind: "gone" }
    : { kind: "unavailable" };
}
