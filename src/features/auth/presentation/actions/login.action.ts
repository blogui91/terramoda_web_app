"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { LoginOutcome } from "../../application/dto/login-outcome";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";
import { createLoginUseCase } from "../../composition";
import { loginInputSchema } from "../schemas/login.schema";

export type LoginActionResult =
  | LoginOutcome
  | {
      readonly kind: "invalid-input";
      readonly fieldErrors: Partial<
        Record<"phone" | "password" | "portal", string[]>
      >;
    }
  | { readonly kind: "unavailable" };

export async function loginAction(
  _previous: LoginActionResult | null,
  formData: FormData,
): Promise<LoginActionResult> {
  const parsed = loginInputSchema.safeParse({
    phone: formData.get("phone"),
    password: formData.get("password"),
    portal: formData.get("portal"),
  });

  if (!parsed.success) {
    return {
      kind: "invalid-input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  let outcome: LoginOutcome;

  try {
    outcome = await createLoginUseCase().execute(parsed.data);
  } catch (error) {
    if (error instanceof AuthRepositoryError) {
      console.error(`[auth] ${error.name}: ${error.message}`);

      return { kind: "unavailable" };
    }

    throw error;
  }

  if (outcome.kind === "authenticated") redirect("/");
  if (outcome.kind === "mfa-required") redirect("/login/mfa");
  if (outcome.kind === "password-change-required") redirect("/change-password");

  return outcome;
}
