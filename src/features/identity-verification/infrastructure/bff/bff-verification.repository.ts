import "client-only";

import { z } from "zod";
import type { VerificationRepository } from "../../application/ports/verification.repository";
import type { VerificationSession } from "../../domain/entities/verification-session";

const sessionResponseSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.string().min(1).optional(),
});

// Pide a nuestra ruta BFF la sesión del SDK de Incode.
export class BffVerificationRepository implements VerificationRepository {
  constructor(private readonly endpoint: string) {}

  async createSession(signal?: AbortSignal): Promise<VerificationSession> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Failed to create verification session: ${response.status}`,
      );
    }

    const data: unknown = await response.json();

    return sessionResponseSchema.parse(data);
  }
}
