import { isPlausibleLinkToken } from "./link-token";

// La liga que recibe el empleado por correo: <origen>/onboarding/<token>.
// El QR de escritorio lleva esa misma liga, así que el teléfono entra por el
// mismo camino que quien abre el correo. Devuelve null si el token no es válido.
export function buildHandoffLink(
  appOrigin: string,
  linkToken: string,
): string | null {
  if (!isPlausibleLinkToken(linkToken)) return null;

  return new URL(
    `/onboarding/${encodeURIComponent(linkToken)}`,
    appOrigin,
  ).toString();
}
