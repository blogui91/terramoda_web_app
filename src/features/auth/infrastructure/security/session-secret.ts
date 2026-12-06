import "server-only";

import { z } from "zod";

const envSchema = z.object({
  AUTH_SESSION_SECRET: z.string().min(43),
});

export function getSessionSecret(): string {
  return envSchema.parse(process.env).AUTH_SESSION_SECRET;
}
