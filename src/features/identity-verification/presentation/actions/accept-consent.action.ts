"use server";

import { redirect } from "next/navigation";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { createAcceptConsentUseCase } from "../../composition.server";
import {
  EXPIRED_LINK_PATH,
  INVALID_LINK_PATH,
  ONBOARDING_PATH,
} from "../session/onboarding-destination";

export type AcceptConsentActionResult =
  // Se envió sin marcar la casilla (la pantalla ya lo impide; aquí se vuelve a exigir).
  { readonly kind: "not-accepted" } | { readonly kind: "unavailable" };

export async function acceptConsentAction(
  _previous: AcceptConsentActionResult | null,
  formData: FormData,
): Promise<AcceptConsentActionResult> {
  if (formData.get("accepted") !== "on") return { kind: "not-accepted" };

  let outcome: Awaited<
    ReturnType<ReturnType<typeof createAcceptConsentUseCase>["execute"]>
  >;

  try {
    outcome = await createAcceptConsentUseCase().execute();
  } catch (error) {
    if (error instanceof OnboardingRepositoryError) {
      console.error(`[onboarding] ${error.name}: ${error.message}`);

      return { kind: "unavailable" };
    }

    throw error;
  }

  // redirect() lanza una excepción: se llama fuera del try/catch.
  if (outcome.kind === "no-link" || outcome.kind === "not-found") {
    redirect(INVALID_LINK_PATH);
  }
  if (outcome.kind === "expired") redirect(EXPIRED_LINK_PATH);

  // "accepted" o "conflict": /onboarding decide el paso que sigue.
  redirect(ONBOARDING_PATH);
}
