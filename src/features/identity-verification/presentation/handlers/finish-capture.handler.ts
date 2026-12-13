import "server-only";

import { z } from "zod";
import type { FinishCaptureOutcome } from "../../application/dto/capture-outcomes";
import { createFinishCaptureUseCase } from "../../composition.server";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";
import { isSameOrigin } from "./same-origin";

const bodySchema = z.object({ interviewId: z.string().min(1).max(128) });

export async function finishCaptureHandler(
  request: Request,
): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("forbidden");

  const body = bodySchema.safeParse(await request.json().catch(() => null));

  if (!body.success) return errorResponse("invalid-body");

  let outcome: FinishCaptureOutcome;

  try {
    outcome = await createFinishCaptureUseCase().execute(body.data.interviewId);
  } catch (error) {
    return repositoryFailure(error);
  }

  if (outcome.kind === "finished") {
    return noStoreJson({ nextStep: outcome.nextStep });
  }

  return errorResponse(outcome.kind);
}
