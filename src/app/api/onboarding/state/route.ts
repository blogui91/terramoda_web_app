import { getSession } from "@terramoda/features/onboarding/server/core";
import { json, noLink } from "@terramoda/features/onboarding/server/http";
import { readLinkToken } from "@terramoda/features/onboarding/server/link-cookie";

// La pantalla de escritorio pregunta esto cada 3 s para saber si el teléfono ya
// terminó la captura. Solo devuelve el paso, nunca datos del empleado ni el token.
export async function GET() {
  const token = await readLinkToken();

  if (!token) return noLink();

  const result = await getSession(token);

  if (!result.ok)
    return json({ error: "link-problem", status: result.status }, 502);

  return json({
    nextStep: result.data.nextStep,
    verificationStatus: result.data.verificationStatus,
  });
}
