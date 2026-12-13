import "client-only";

import type { ProgressReadResult } from "../../application/dto/onboarding-progress";
import type { OnboardingProgressSource } from "../../application/ports/onboarding-progress.source";
import { interpretProgressResponse } from "./onboarding-progress.mapper";

// Avance del empleado según Core, leído de nuestra ruta BFF (lo consulta la
// pantalla de espera de escritorio).
export class BffOnboardingProgressSource implements OnboardingProgressSource {
  async read(signal: AbortSignal): Promise<ProgressReadResult> {
    const response = await fetch("/api/onboarding/state", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    const body: unknown = await response.json().catch(() => null);

    return interpretProgressResponse(response.status, body);
  }
}
