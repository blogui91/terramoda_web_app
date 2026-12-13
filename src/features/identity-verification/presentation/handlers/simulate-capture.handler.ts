import "server-only";

import { z } from "zod";
import type { FinishCaptureOutcome } from "../../application/dto/capture-outcomes";
import { createSimulateCaptureUseCase } from "../../composition.server";
import { isFakeCaptureEnabled } from "../../infrastructure/capture/capture-provider.config";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";
import { isSameOrigin } from "./same-origin";

const bodySchema = z.object({
  result: z.enum(["pending", "approved", "temporary-error", "manual-review"]),
});

// SOLO DESARROLLO. Fuera de él (o sin IDENTITY_PROVIDER=fake) responde 404 como si
// la ruta no existiera, antes de leer la petición o tocar cualquier servicio.
export async function simulateCaptureHandler(
  request: Request,
): Promise<Response> {
  if (!isFakeCaptureEnabled()) return new Response(null, { status: 404 });

  if (!isSameOrigin(request)) return errorResponse("forbidden");

  const body = bodySchema.safeParse(await request.json().catch(() => null));

  if (!body.success) return errorResponse("invalid-body");

  let outcome: FinishCaptureOutcome;

  try {
    outcome = await createSimulateCaptureUseCase().execute(body.data.result);
  } catch (error) {
    return repositoryFailure(error);
  }

  if (outcome.kind === "finished") {
    return noStoreJson({ nextStep: outcome.nextStep });
  }

  return errorResponse(outcome.kind);
}
