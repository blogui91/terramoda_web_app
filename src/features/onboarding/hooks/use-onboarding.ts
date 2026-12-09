"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { OnboardingStep, VerificationStatus } from "../server/core";

// Lo que el navegador hace con React Query: llamar a NUESTRAS rutas /api/onboarding/*.
// Ninguna lleva el token: viaja en la cookie HttpOnly, que el navegador manda solo.

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Error ${status}`);
  }
}

async function callApi<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!response.ok) throw new ApiError(response.status);

  return (await response.json()) as T;
}

// Pide la sesión del SDK de Incode. Devuelve lo único que el SDK necesita.
export function useStartCapture() {
  return useMutation({
    mutationFn: () =>
      callApi<{ token: string; interviewId: string }>(
        "/api/onboarding/capture/session",
        {},
      ),
  });
}

// El SDK terminó: avisamos al servidor (y él a Core).
export function useFinishCapture() {
  return useMutation({
    mutationFn: (interviewId: string) =>
      callApi<{ nextStep: OnboardingStep }>("/api/onboarding/capture/finish", {
        interviewId,
      }),
  });
}

// SOLO DESARROLLO (IDENTITY_PROVIDER=fake).
export function useSimulateCapture() {
  return useMutation({
    mutationFn: (result: VerificationStatus) =>
      callApi<{ ok: true }>("/api/onboarding/capture/simulate", { result }),
  });
}

// Pantalla de escritorio: consulta el avance cada pollMs hasta que el teléfono termine.
export function useOnboardingState(pollMs: number) {
  return useQuery({
    queryKey: ["onboarding-state"],
    queryFn: () =>
      callApi<{
        nextStep: OnboardingStep;
        verificationStatus: VerificationStatus;
      }>("/api/onboarding/state"),
    refetchInterval: pollMs,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
