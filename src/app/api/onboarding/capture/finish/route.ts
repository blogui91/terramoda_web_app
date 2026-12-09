import { finishCapture } from "@terramoda/features/onboarding/server/core";
import {
  coreFailure,
  forbidden,
  isSameOrigin,
  json,
  noLink,
} from "@terramoda/features/onboarding/server/http";
import { readLinkToken } from "@terramoda/features/onboarding/server/link-cookie";
import { z } from "zod";

const bodySchema = z.object({ interviewId: z.string().min(1).max(200) });

// El SDK terminó (onFinish): el navegador nos avisa y nosotros avisamos a Core.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return forbidden();

  const token = await readLinkToken();

  if (!token) return noLink();

  const body = bodySchema.safeParse(await request.json().catch(() => null));

  if (!body.success) return json({ error: "invalid-body" }, 400);

  const result = await finishCapture(token, body.data.interviewId);

  if (!result.ok) return coreFailure(result);

  return json({ nextStep: result.data.next_step });
}
