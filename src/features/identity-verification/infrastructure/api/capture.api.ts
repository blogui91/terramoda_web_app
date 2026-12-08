import "client-only";

import { z } from "zod";
import type { OnboardingProgressSource } from "../../application/ports/onboarding-progress-source";
import type { VerificationStatus } from "../../domain/onboarding-session";
import { interpretProgressResponse } from "./onboarding-progress.mapper";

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

const handoffSchema = z.object({ url: z.url({ protocol: /^https?$/ }) });

// Liga del empleado para el QR de escritorio. Solo se pide cuando se va a mostrar.
export async function fetchHandoffLink(signal: AbortSignal): Promise<string> {
  const response = await fetch("/api/onboarding/handoff", {
    method: "GET",
    cache: "no-store",
    credentials: "same-origin",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Handoff request failed: ${response.status}`);
  }

  return handoffSchema.parse(await response.json()).url;
}

// Avance del empleado según Core (lo consulta la pantalla de espera de escritorio).
export const onboardingProgressSource: OnboardingProgressSource = {
  async read(signal) {
    const response = await fetch("/api/onboarding/state", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    const body: unknown = await response.json().catch(() => null);

    return interpretProgressResponse(response.status, body);
  },
};

// Solo desarrollo (la ruta responde 404 si el adaptador falso no está habilitado).
export function simulateCapture(result: VerificationStatus): Promise<void> {
  return postJson("/api/onboarding/capture/simulate", { result });
}
