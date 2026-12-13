import type { VerificationStatus } from "../../domain/onboarding-session";

// La captura vista desde el navegador. El navegador nunca habla con Core ni
// conoce el token de la liga (viaja en una cookie HttpOnly).
export interface CaptureRepository {
  finishCapture(interviewId: string): Promise<void>;
  // Liga del empleado para el QR de escritorio.
  fetchHandoffLink(signal: AbortSignal): Promise<string>;
  // Solo desarrollo: sustituye a la captura real de Incode.
  simulateCapture(result: VerificationStatus): Promise<void>;
}
