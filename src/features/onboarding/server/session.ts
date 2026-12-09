import "server-only";

import { redirect } from "next/navigation";
import {
  getSession,
  type OnboardingSession,
  type OnboardingStep,
} from "./core";
import { readLinkToken } from "./link-cookie";

// Destinos FIJOS: ninguna redirección usa un valor que venga del navegador.
export const PATHS = {
  start: "/onboarding",
  consent: "/onboarding/consent",
  capture: "/onboarding/capture",
  data: "/onboarding/data",
  login: "/login?notice=onboarding-completed",
  invalidLink: "/onboarding/invalid-link",
  expiredLink: "/onboarding/expired-link",
  unavailable: "/onboarding/unavailable",
} as const;

const PATH_BY_STEP: Record<OnboardingStep, string> = {
  consent: PATHS.consent,
  capture: PATHS.capture,
  provide_missing_data: PATHS.data,
  login: PATHS.login,
};

export const pathForStep = (step: OnboardingStep) => PATH_BY_STEP[step];

// Qué pantalla de error corresponde a un fallo de Core (status 0 = Core caído).
export function pathForFailure(status: number): string {
  if (status === 404) return PATHS.invalidLink;
  if (status === 410) return PATHS.expiredLink;

  return PATHS.unavailable;
}

// Lee la cookie y le pregunta a Core en qué paso va el empleado.
// Si algo falla, redirige a la pantalla de error que toque.
export async function loadSession(): Promise<OnboardingSession> {
  const token = await readLinkToken();

  if (!token) redirect(PATHS.invalidLink);

  const result = await getSession(token);

  if (!result.ok) redirect(pathForFailure(result.status));

  return result.data;
}

// Cada pantalla (consent, capture, data) empieza con esto: si al empleado
// no le toca esta pantalla, lo manda a la que sí.
export async function requireStep(step: OnboardingStep) {
  const session = await loadSession();

  if (session.nextStep !== step) redirect(pathForStep(session.nextStep));

  return session;
}
