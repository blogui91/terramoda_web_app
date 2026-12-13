"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ChangePasswordOutcome } from "../../application/dto/change-password-outcome";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";
import { createChangePasswordUseCase } from "../../composition";
import { changePasswordInputSchema } from "../schemas/change-password.schema";

type FieldName = "currentPassword" | "newPassword" | "confirmPassword";

export type ChangePasswordActionResult =
  | ChangePasswordOutcome
  | {
      readonly kind: "invalid-input";
      readonly fieldErrors: Partial<Record<FieldName, string[]>>;
    }
  | { readonly kind: "unavailable" };

export async function changePasswordAction(
  _previous: ChangePasswordActionResult | null,
  formData: FormData,
): Promise<ChangePasswordActionResult> {
  const parsed = changePasswordInputSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      kind: "invalid-input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  let outcome: ChangePasswordOutcome;

  try {
    outcome = await createChangePasswordUseCase().execute(
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
  } catch (error) {
    if (error instanceof AuthRepositoryError) {
      console.error(`[auth] ${error.name}: ${error.message}`);

      return { kind: "unavailable" };
    }

    throw error;
  }

  if (outcome.kind === "changed") redirect("/login?notice=password-changed");
  if (outcome.kind === "no-session") {
    redirect("/login?notice=password-change-expired");
  }

  return outcome;
}
