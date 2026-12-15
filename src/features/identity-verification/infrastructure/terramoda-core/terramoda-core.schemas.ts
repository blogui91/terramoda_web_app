import { z } from "zod";

export const coreNextStepSchema = z.enum([
  "consent",
  "capture",
  "provide_missing_data",
  "login",
]);

export const coreVerificationStatusSchema = z.enum([
  "pending",
  "approved",
  "temporary_error",
  "manual_review",
]);

export type CoreNextStep = z.infer<typeof coreNextStepSchema>;
export type CoreVerificationStatus = z.infer<
  typeof coreVerificationStatusSchema
>;

export const sessionBodySchema = z.object({
  employee: z
    .object({
      full_name: z.string().min(1).nullish(),
      employee_number: z.string().min(1).nullish(),
    })
    .optional(),
  organization: z.object({ name: z.string().min(1).nullish() }).optional(),
  next_step: coreNextStepSchema,
  verification_status: coreVerificationStatusSchema,
});

// Respuesta de POST onboarding/redeem (objeto de .NET en camelCase).
export const startCaptureBodySchema = z.object({
  sessionToken: z.string().min(1),
  expiresUtc: z.string().min(1),
});

export const captureProgressBodySchema = z.object({
  next_step: coreNextStepSchema,
});

export const completeBodySchema = z.object({
  user_id: z.string().min(1),
});

// Errores problem+json de Core (400/409): solo lo que la web necesita para decidir.
export const problemBodySchema = z.object({
  missing_fields: z.array(z.string()).optional(),
  invalid_fields: z.array(z.string()).optional(),
  field: z.string().optional(),
  next_step: z.string().optional(),
  source: z.string().optional(),
});
