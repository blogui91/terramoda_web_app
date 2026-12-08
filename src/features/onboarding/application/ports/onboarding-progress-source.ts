import type { ProgressReadResult } from "../dto/onboarding-progress";

// De dónde se lee el avance del empleado (en el navegador: nuestra ruta BFF).
export interface OnboardingProgressSource {
  read(signal: AbortSignal): Promise<ProgressReadResult>;
}
