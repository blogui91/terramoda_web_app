"use server";

import { redirect } from "next/navigation";
import {
  type AdditionalDataField,
  additionalDataSchema,
} from "./schemas/additional-data.schema";
import {
  acceptConsent,
  completeOnboarding,
  formFieldsFromProblem,
} from "./server/core";
import { clearLinkToken, readLinkToken } from "./server/link-cookie";
import { PATHS, pathForFailure } from "./server/session";

// Server actions: funciones que corren en el SERVIDOR pero se llaman desde un
// formulario o desde el navegador como si fueran una función normal. Next verifica
// el origen solo, así que no hace falta hacerlo a mano. Leen el token de la cookie.

// ---- Consentimiento -------------------------------------------------------

export type AcceptConsentResult =
  | { kind: "not-accepted" } // enviaron sin marcar la casilla
  | { kind: "unavailable" };

export async function acceptConsentAction(
  _previous: AcceptConsentResult | null,
  formData: FormData,
): Promise<AcceptConsentResult> {
  // La pantalla ya bloquea el botón, pero el servidor vuelve a exigirlo.
  if (formData.get("accepted") !== "on") return { kind: "not-accepted" };

  const token = await readLinkToken();

  if (!token) redirect(PATHS.invalidLink);

  const result = await acceptConsent(token);

  // 409 = ya no corresponde aceptar (p. ej. ya aceptó): /onboarding decide el paso.
  if (!result.ok && result.status !== 409) {
    if (result.status === 404 || result.status === 410) {
      redirect(pathForFailure(result.status));
    }

    return { kind: "unavailable" };
  }

  redirect(PATHS.start);
}

// ---- Datos adicionales + contraseña -----------------------------------------

export type CompleteOnboardingResult =
  | { kind: "done" } // cuenta creada: el navegador va a /login
  | { kind: "restart" } // la liga cambió o falta algo: ir a /onboarding y que decida
  | {
      kind: "field-errors";
      errors: Partial<Record<AdditionalDataField, string>>;
    }
  | { kind: "message"; text: string };

const UNAVAILABLE = {
  kind: "message",
  text: "Servicio no disponible. Intenta de nuevo.",
} as const;

export async function completeOnboardingAction(
  input: unknown,
): Promise<CompleteOnboardingResult> {
  // El formulario ya validó, pero un navegador puede mandar cualquier cosa.
  const values = additionalDataSchema.safeParse(input);

  if (!values.success) return { kind: "message", text: "Revisa tus datos." };

  const token = await readLinkToken();

  if (!token) return { kind: "restart" };

  const result = await completeOnboarding(token, values.data);

  if (result.ok) {
    await clearLinkToken(); // ya no se necesita
    return { kind: "done" };
  }

  const { status, problem } = result;

  if (status === 404 || status === 410 || problem.next_step === "capture") {
    return { kind: "restart" };
  }

  if (status === 400 && problem.source === "ecomoda-auth") {
    return {
      kind: "field-errors",
      errors: { password: "Esta contraseña no fue aceptada. Prueba con otra." },
    };
  }

  const fields = formFieldsFromProblem(problem);

  if ((status === 400 || status === 409) && fields.length > 0) {
    const text =
      status === 409
        ? "Ya existe un registro con este dato."
        : "Revisa este dato.";

    return {
      kind: "field-errors",
      errors: Object.fromEntries(fields.map((field) => [field, text])),
    };
  }

  if (status === 409) {
    return { kind: "message", text: "Ya existe una cuenta con estos datos." };
  }

  return UNAVAILABLE;
}
