import "client-only";

import { z } from "zod";
import type { VerificationRepository } from "../../application/ports/verification.repository";

const sessionResponseSchema = z.object({
  token: z.string().min(1),
  interviewId: z.string().min(1),
});

export function createVerificationRepository(
  endpoint: string,
): VerificationRepository {
  return {
    async createSession(signal) {
      const response = await fetch(endpoint, {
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
    },
  };
}
