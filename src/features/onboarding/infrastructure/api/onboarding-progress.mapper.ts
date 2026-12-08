import { z } from "zod";
import type { ProgressReadResult } from "../../application/dto/onboarding-progress";

const bodySchema = z.object({
  nextStep: z.enum(["capture", "additional-data", "login"]),
  verificationStatus: z.enum([
    "pending",
    "approved",
    "temporary-error",
    "manual-review",
  ]),
});

// Sin cookie de liga (401), liga inexistente (404) o vencida (410): esperar más no sirve.
const LINK_GONE_STATUSES = new Set([401, 404, 410]);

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

  return LINK_GONE_STATUSES.has(status)
    ? { kind: "gone" }
    : { kind: "unavailable" };
}
