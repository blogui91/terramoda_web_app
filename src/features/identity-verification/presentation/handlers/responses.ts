import { NextResponse } from "next/server";
import { OnboardingGatewayError } from "../../application/errors/onboarding-gateway-error";

const NO_STORE = { "Cache-Control": "no-store" };

const STATUS_BY_ERROR = {
  "invalid-body": 400,
  "no-link": 401,
  forbidden: 403,
  "not-found": 404,
  conflict: 409,
  "already-completed": 409,
  expired: 410,
} as const;

export type ErrorKind = keyof typeof STATUS_BY_ERROR;

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function errorResponse(kind: ErrorKind): NextResponse {
  return noStoreJson({ error: kind }, STATUS_BY_ERROR[kind]);
}

// Fallo del servicio: 502 con mensaje fijo y log solo con nombre y mensaje.
// Cualquier otro error es un bug y se vuelve a lanzar.
export function gatewayFailure(error: unknown): NextResponse {
  if (error instanceof OnboardingGatewayError) {
    console.error(`[onboarding] ${error.name}: ${error.message}`);

    return noStoreJson({ error: "unavailable" }, 502);
  }

  throw error;
}
