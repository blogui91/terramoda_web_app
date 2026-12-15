import "client-only";
import type { CaptureRepository } from "./application/ports/capture.repository";
import { CreateVerificationSessionUseCase } from "./application/use-cases/create-verification-session.use-case";
import { WatchOnboardingProgressUseCase } from "./application/use-cases/watch-onboarding-progress.use-case";
import type { VerificationSession } from "./domain/entities/verification-session";
import type { VerificationStatus } from "./domain/onboarding-session";
import { BffCaptureRepository } from "./infrastructure/bff/bff-capture.repository";
import { BffOnboardingProgressSource } from "./infrastructure/bff/bff-onboarding-progress.source";
import { BffVerificationRepository } from "./infrastructure/bff/bff-verification.repository";

// Pide a una ruta BFF la sesión de Incode (token + interviewId). La API key nunca
// sale del servidor.
export function requestVerificationSession(
  endpoint = "/api/identity-verification/session",
  signal?: AbortSignal,
): Promise<VerificationSession> {
  return new CreateVerificationSessionUseCase(
    new BffVerificationRepository(endpoint),
  ).execute(signal);
}

// Llamadas del navegador a las rutas BFF de la captura (/api/onboarding/*).
export function createCaptureServices() {
  const repository: CaptureRepository = new BffCaptureRepository();

  return {
    finish: (interviewId: string) => repository.finishCapture(interviewId),
    fetchHandoffLink: (signal: AbortSignal) =>
      repository.fetchHandoffLink(signal),
    // Solo desarrollo: la ruta responde 404 si el adaptador falso no está habilitado.
    simulate: (result: VerificationStatus) =>
      repository.simulateCapture(result),
  };
}

export type CaptureServices = ReturnType<typeof createCaptureServices>;

export function createWatchOnboardingProgressUseCase(): WatchOnboardingProgressUseCase {
  return new WatchOnboardingProgressUseCase(new BffOnboardingProgressSource());
}
