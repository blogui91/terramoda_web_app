import type { VerificationStatus } from "../../domain/onboarding-session";

// Mensajes fijos según el estado de verificación; nunca texto que venga del servidor.
export function verificationNotice(status: VerificationStatus): string | null {
  switch (status) {
    case "temporary-error":
      return "Tu verificación de identidad no pudo completarse por un problema temporal. Puedes terminar tu registro.";
    case "manual-review":
      return "Tu verificación de identidad está en revisión. Puedes terminar tu registro mientras tanto.";
    case "pending":
    case "approved":
      return null;
  }
}
