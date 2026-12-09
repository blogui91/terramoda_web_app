import { simulateCapture } from "@terramoda/features/onboarding/server/core";
import {
  coreFailure,
  forbidden,
  isSameOrigin,
  json,
  noLink,
} from "@terramoda/features/onboarding/server/http";
import { readLinkToken } from "@terramoda/features/onboarding/server/link-cookie";
import { z } from "zod";

const bodySchema = z.object({
  result: z.enum(["pending", "approved", "temporary_error", "manual_review"]),
});

// SOLO DESARROLLO (IDENTITY_PROVIDER=fake): reemplaza al SDK de Incode.
// Fuera de ese modo responde 404 como si la ruta no existiera.
export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.IDENTITY_PROVIDER !== "fake"
  ) {
    return new Response(null, { status: 404 });
  }

  if (!isSameOrigin(request)) return forbidden();

  const token = await readLinkToken();

  if (!token) return noLink();

  const body = bodySchema.safeParse(await request.json().catch(() => null));

  if (!body.success) return json({ error: "invalid-body" }, 400);

  const result = await simulateCapture(token, body.data.result);

  if (!result.ok) return coreFailure(result);

  return json({ ok: true });
}
