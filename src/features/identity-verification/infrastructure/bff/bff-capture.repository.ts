import "client-only";

import { z } from "zod";
import type { CaptureRepository } from "../../application/ports/capture.repository";
import type { VerificationStatus } from "../../domain/onboarding-session";

const handoffSchema = z.object({ url: z.url({ protocol: /^https?$/ }) });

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

// Llamadas del navegador a las rutas BFF de la captura (/api/onboarding/*).
export class BffCaptureRepository implements CaptureRepository {
  finishCapture(interviewId: string): Promise<void> {
    return postJson("/api/onboarding/capture/finish", { interviewId });
  }

  // Solo se pide cuando se va a mostrar el QR.
  async fetchHandoffLink(signal: AbortSignal): Promise<string> {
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

  // La ruta responde 404 si el adaptador falso no está habilitado.
  simulateCapture(result: VerificationStatus): Promise<void> {
    return postJson("/api/onboarding/capture/simulate", { result });
  }
}
