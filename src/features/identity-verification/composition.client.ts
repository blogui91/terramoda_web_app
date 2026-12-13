import "client-only";
import type { CaptureRepository } from "./application/ports/capture.repository";
import { ActivateVerificationSessionUseCase } from "./application/use-cases/activate-verification-session.use-case";
import { CreateVerificationSessionUseCase } from "./application/use-cases/create-verification-session.use-case";
import { WatchOnboardingProgressUseCase } from "./application/use-cases/watch-onboarding-progress.use-case";
import type { VerificationStatus } from "./domain/onboarding-session";
import { BffCaptureRepository } from "./infrastructure/bff/bff-capture.repository";
import { BffOnboardingProgressSource } from "./infrastructure/bff/bff-onboarding-progress.source";
import { BffVerificationRepository } from "./infrastructure/bff/bff-verification.repository";
import { incodeSdk } from "./infrastructure/incode/incode.client";
import { incodeConfig } from "./infrastructure/incode/incode.config";

export function createVerificationServices(
  endpoint = "/api/identity-verification/session",
) {
  const createSession = new CreateVerificationSessionUseCase(
    new BffVerificationRepository(endpoint),
  );
  const activateSession = new ActivateVerificationSessionUseCase(incodeSdk);
  return {
    initialize: () => incodeSdk.initialize(),
    createSession: (signal?: AbortSignal) => createSession.execute(signal),
    activateSession: (token: string) => activateSession.execute(token),
  };
}

export type VerificationServices = ReturnType<
  typeof createVerificationServices
>;

// Idioma con el que se monta el Web Component <incode-flow>.
export function getIncodeLanguage(): string {
  return incodeConfig.language;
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
