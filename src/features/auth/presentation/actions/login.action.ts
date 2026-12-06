"use server";

import { z } from "zod";
import type { LoginOutcome } from "../../application/dto/login-outcome";
import { AuthGatewayError } from "../../application/errors/auth-gateway-error";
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

  try {
    return await createLoginUseCase().execute(parsed.data);
  } catch (error) {
    if (error instanceof AuthGatewayError) {
      console.error(`[auth] ${error.name}: ${error.message}`);

      return { kind: "unavailable" };
    }

    throw error;
  }
}
