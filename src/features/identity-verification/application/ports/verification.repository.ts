import type { VerificationSession } from "../../domain/entities/verification-session";

export interface VerificationRepository {
  createSession(signal?: AbortSignal): Promise<VerificationSession>;
}
