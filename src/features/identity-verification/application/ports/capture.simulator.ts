import type { FinishCaptureResult } from "../../domain/capture-result";
import type { VerificationStatus } from "../../domain/onboarding-session";

// Solo para desarrollo: sustituye al SDK de Incode (que necesita credenciales reales).
export interface CaptureSimulator {
  simulate(
    linkToken: string,
    result: VerificationStatus,
  ): Promise<FinishCaptureResult>;
}
