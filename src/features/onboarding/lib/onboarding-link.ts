// Enlace de onboarding de un empleado: el mismo que llega por correo.
// Lo usa el QR de escritorio y el redirectUrl que se manda al backend.
export function onboardingLink(origin: string, token: string): string {
  return `${origin}/onboarding/${encodeURIComponent(token)}`;
}
