import "server-only";

import { NextResponse } from "next/server";
import type { CoreResult } from "./core";

// Las server actions ya verifican el origen; las rutas /api no. Esta es esa
// verificación: la petición debe venir de esta misma página. Si no trae ni
// Origin ni Sec-Fetch-Site, se rechaza (falla cerrada).
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (origin) {
    try {
      return new URL(origin).host === request.headers.get("host");
    } catch {
      return false;
    }
  }

  return request.headers.get("sec-fetch-site") === "same-origin";
}

// JSON que el navegador nunca debe guardar en caché.
export function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export const forbidden = () => json({ error: "forbidden" }, 403);
export const noLink = () => json({ error: "no-link" }, 401);

// Si Core falló, el navegador solo se entera de la clase de problema, no del detalle.
export function coreFailure(
  result: Extract<CoreResult<unknown>, { ok: false }>,
) {
  const { status } = result;

  if (status === 404 || status === 409 || status === 410) {
    return json({ error: "link-problem" }, status);
  }

  return json({ error: "unavailable" }, 502);
}
