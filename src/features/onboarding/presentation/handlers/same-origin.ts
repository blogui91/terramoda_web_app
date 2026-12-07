// Los Route Handlers no traen la verificación de origen que sí tienen las Server
// Actions. La cookie es SameSite=Lax (no viaja en POST de otros sitios); esto es
// una segunda barrera. Falla cerrada: sin Origin ni Sec-Fetch-Site, se rechaza.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (origin) {
    const host = request.headers.get("host");

    try {
      return host !== null && new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  return request.headers.get("sec-fetch-site") === "same-origin";
}
