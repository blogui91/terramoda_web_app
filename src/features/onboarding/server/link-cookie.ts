import "server-only";

import { cookies } from "next/headers";

// El token de la liga vive SOLO en esta cookie. "HttpOnly" = JavaScript del
// navegador no puede leerla; solo el servidor la ve en cada petición.
// En producción lleva "__Host-" (obliga a Secure y a path "/") y "Secure".
const COOKIE_NAME = `${process.env.NODE_ENV === "production" ? "__Host-" : ""}tm_onboarding`;

export const LINK_COOKIE_MAX_AGE_SECONDS = 2 * 60 * 60; // 2 h para terminar el alta

// "Lax" (no "Strict"): el empleado llega desde un correo, o sea desde otro sitio,
// y una cookie Strict no viajaría en ese primer salto.
export const linkCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: LINK_COOKIE_MAX_AGE_SECONDS,
} as const;

export const linkCookieName = COOKIE_NAME;

export async function readLinkToken(): Promise<string | null> {
  const store = await cookies();

  return store.get(COOKIE_NAME)?.value || null;
}

export async function clearLinkToken(): Promise<void> {
  const store = await cookies();

  store.delete(COOKIE_NAME);
}
