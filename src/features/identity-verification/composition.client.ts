import "client-only";
import { activateVerificationSession } from "./application/use-cases/activate-verification-session";
import { createVerificationSession } from "./application/use-cases/create-verification-session";
import { createVerificationRepository } from "./infrastructure/api/verification.api";
import { incodeSdk } from "./infrastructure/incode/incode.client";

export function createVerificationServices(
  endpoint = "/api/identity-verification/session",
) {
  const repository = createVerificationRepository(endpoint);
  return {
    initialize: () => incodeSdk.initialize(),
    createSession: (signal?: AbortSignal) =>
      createVerificationSession(repository, signal),
    activateSession: (token: string) =>
      activateVerificationSession(incodeSdk, token),
  };
}

export type VerificationServices = ReturnType<
  typeof createVerificationServices
>;
