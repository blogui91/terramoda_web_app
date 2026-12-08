import type { OnboardingSession } from "../../domain/onboarding-session";

// Lo único que necesita saber la pantalla de espera: en qué paso va el empleado y
// cómo va su verificación. Sin nombre ni datos personales.
export type OnboardingProgress = Pick<
  OnboardingSession,
  "nextStep" | "verificationStatus"
>;

export type ProgressReadResult =
  | { readonly kind: "progress"; readonly progress: OnboardingProgress }
  // La liga ya no sirve (sin cookie, no existe o venció): no tiene caso seguir esperando.
  | { readonly kind: "gone" }
  // Fallo pasajero (red, servicio caído): se puede reintentar.
  | { readonly kind: "unavailable" };
