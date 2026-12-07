const PREFIX = process.env.NODE_ENV === "production" ? "__Host-" : "";

export const ONBOARDING_COOKIE = {
  link: `${PREFIX}tm_onboarding`,
} as const;

// La cookie vive lo que dura un intento razonable de completar el alta. Core sigue
// siendo quien decide si la liga vale: se vuelve a consultar en cada pantalla.
export const LINK_COOKIE_MAX_AGE_SECONDS = 2 * 60 * 60;

// SameSite=Lax (no Strict, como las de auth): el empleado llega desde un correo,
// o sea desde otro sitio, y una cookie Strict puesta en esa cadena de redirecciones
// no se enviaría en el primer salto.
export function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}
