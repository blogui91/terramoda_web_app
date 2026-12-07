import "client-only";

import type { VerificationStatus } from "../../domain/onboarding-session";

// Llamadas del navegador a las rutas BFF de la captura. El navegador nunca habla
// con Core ni conoce el token de la liga (viaja en una cookie HttpOnly).

async function postJson(url: string, body: unknown): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
  });

  if (!response.ok) {
    throw new Error(`Capture request failed: ${response.status}`);
  }
}

export function finishCapture(interviewId: string): Promise<void> {
  return postJson("/api/onboarding/capture/finish", { interviewId });
}

// Solo desarrollo (la ruta responde 404 si el adaptador falso no está habilitado).
export function simulateCapture(result: VerificationStatus): Promise<void> {
  return postJson("/api/onboarding/capture/simulate", { result });
}
