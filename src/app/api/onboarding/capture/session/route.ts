import { startCapture } from "@terramoda/features/onboarding/server/core";
import {
  coreFailure,
  forbidden,
  isSameOrigin,
  json,
  noLink,
} from "@terramoda/features/onboarding/server/http";
import { readLinkToken } from "@terramoda/features/onboarding/server/link-cookie";

// El navegador pide aquí la sesión del SDK de Incode. Nosotros se la pedimos a
// Core con el token de la cookie. Al navegador solo le damos lo que el SDK necesita.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return forbidden();

  const token = await readLinkToken();

  if (!token) return noLink();

  const result = await startCapture(token);

  if (!result.ok) return coreFailure(result);

  return json({
    token: result.data.sdkToken,
    interviewId: result.data.interviewId,
  });
}
