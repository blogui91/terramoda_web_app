import type { VerificationRepository } from "../ports/verification.repository";

export function createVerificationSession(
  repository: VerificationRepository,
  signal?: AbortSignal,
) {
  return repository.createSession(signal);
}
