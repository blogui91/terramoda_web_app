import { z } from "zod";

export const sessionBodySchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1),
  scope: z.enum(["Admin", "User"]),
  must_change_password: z.boolean().optional(),
});

export const mfaBodySchema = z.object({
  mfa_token: z.string().min(1),
  expires_in: z.number().positive(),
});
