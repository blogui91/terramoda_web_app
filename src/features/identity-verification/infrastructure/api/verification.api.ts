import 'client-only';

import { z } from 'zod';

const sessionResponseSchema = z.object({
  token: z.string().min(1),
  interviewId: z.string().min(1),
});

export type VerificationSession = z.infer<
  typeof sessionResponseSchema
>;

export async function createVerificationSession(
  signal?: AbortSignal
): Promise<VerificationSession> {
  const response = await fetch(
    '/api/identity-verification/session',
    {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Failed to create verification session: ${response.status}`
    );
  }

  const data: unknown = await response.json();

  return sessionResponseSchema.parse(data);
}
