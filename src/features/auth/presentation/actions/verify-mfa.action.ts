"use server";

import { redirect } from "next/navigation";
import type { MfaOutcome } from "../../application/dto/mfa-outcome";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";
import { createVerifyMfaUseCase } from "../../composition";
import { mfaInputSchema } from "../schemas/mfa.schema";

export type VerifyMfaActionResult =
  | MfaOutcome
  | { readonly kind: "invalid-input" }
  | { readonly kind: "unavailable" };

export async function verifyMfaAction(
  _previous: VerifyMfaActionResult | null,
  formData: FormData,
): Promise<VerifyMfaActionResult> {
  const parsed = mfaInputSchema.safeParse({ code: formData.get("code") });

  if (!parsed.success) return { kind: "invalid-input" };

  let outcome: MfaOutcome;

  try {
    outcome = await createVerifyMfaUseCase().execute(parsed.data.code);
  } catch (error) {
    if (error instanceof AuthRepositoryError) {
      console.error(`[auth] ${error.name}: ${error.message}`);

      return { kind: "unavailable" };
    }

    throw error;
  }

  if (outcome.kind === "authenticated") redirect("/");
  if (outcome.kind === "no-challenge") redirect("/login");
  if (outcome.kind === "password-change-required") {
    redirect("/change-password");
  }

  return outcome;
}
