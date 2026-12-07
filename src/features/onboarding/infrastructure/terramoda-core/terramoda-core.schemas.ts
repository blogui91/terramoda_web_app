import { z } from "zod";

export const sessionBodySchema = z.object({
  employee: z.object({ full_name: z.string().min(1).nullish() }).optional(),
  next_step: z.enum(["capture", "provide_missing_data", "login"]),
  verification_status: z.enum([
    "pending",
    "approved",
    "temporary_error",
    "manual_review",
  ]),
});
