import "client-only";
import { ActivateVerificationSessionUseCase } from "./application/use-cases/activate-verification-session.use-case";
import { CreateVerificationSessionUseCase } from "./application/use-cases/create-verification-session.use-case";
import { createVerificationRepository } from "./infrastructure/api/verification.api";
import { incodeSdk } from "./infrastructure/incode/incode.client";

export function createVerificationServices(
  endpoint = "/api/identity-verification/session",
) {
  const createSession = new CreateVerificationSessionUseCase(
    createVerificationRepository(endpoint),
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
