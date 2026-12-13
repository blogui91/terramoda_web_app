import type { VerificationSession } from "../../domain/entities/verification-session";
import type { VerificationRepository } from "../ports/verification.repository";

export class CreateVerificationSessionUseCase {
  constructor(private readonly repository: VerificationRepository) {}

  execute(signal?: AbortSignal): Promise<VerificationSession> {
    return this.repository.createSession(signal);
  }
}
