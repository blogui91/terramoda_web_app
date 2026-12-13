"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { createCompleteOnboardingUseCase } from "../../composition.server";
import type {
  CompleteOnboardingInput,
  OnboardingField,
} from "../../domain/additional-data";
import type { DuplicateField } from "../../domain/complete-onboarding-result";
import { additionalDataInputSchema } from "../schemas/additional-data.schema";
import {
  EXPIRED_LINK_PATH,
  INVALID_LINK_PATH,
  LOGIN_AFTER_ONBOARDING_PATH,
  ONBOARDING_PATH,
} from "../session/onboarding-destination";

const VALUE_FIELDS = [
  "email",
  "rfc",
  "curp",
  "bloodType",
  "street",
  "exteriorNumber",
  "interiorNumber",
  "neighborhood",
  "postalCode",
  "municipality",
  "state",
] as const;

export type FormFieldName = OnboardingField | "confirmPassword";
export type FieldErrors = Partial<Record<FormFieldName, string[]>>;
// Lo que el empleado escribió, sin contraseñas, para no obligarlo a teclear todo otra vez.
export type FormValues = Partial<Record<(typeof VALUE_FIELDS)[number], string>>;

export type CompleteOnboardingActionResult =
  | {
      readonly kind: "invalid-input";
      readonly fieldErrors: FieldErrors;
      readonly values: FormValues;
    }
  | { readonly kind: "password-rejected"; readonly values: FormValues }
  | { readonly kind: "already-registered"; readonly values: FormValues }
  | { readonly kind: "unavailable"; readonly values: FormValues };

const DUPLICATE_LABEL: Record<DuplicateField, string> = {
  email: "este correo",
  rfc: "este RFC",
  curp: "esta CURP",
};

function readString(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function errorsFor(
  fields: readonly FormFieldName[],
  message: string,
): FieldErrors {
  return Object.fromEntries(fields.map((field) => [field, [message]]));
}

export async function completeOnboardingAction(
  _previous: CompleteOnboardingActionResult | null,
  formData: FormData,
): Promise<CompleteOnboardingActionResult> {
  const values: FormValues = Object.fromEntries(
    VALUE_FIELDS.map((name) => [name, readString(formData, name)]),
  );

  const parsed = additionalDataInputSchema.safeParse({
    ...values,
    password: readString(formData, "password"),
    confirmPassword: readString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      kind: "invalid-input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const data = parsed.data;
  const input: CompleteOnboardingInput = {
    data: {
      email: data.email,
      rfc: data.rfc,
      curp: data.curp,
      bloodType: data.bloodType,
      address: {
        street: data.street,
        exteriorNumber: data.exteriorNumber,
        interiorNumber: data.interiorNumber || null,
        neighborhood: data.neighborhood,
        postalCode: data.postalCode,
        municipality: data.municipality,
        state: data.state,
      },
    },
    password: data.password,
  };

  let outcome: Awaited<
    ReturnType<ReturnType<typeof createCompleteOnboardingUseCase>["execute"]>
  >;

  try {
    outcome = await createCompleteOnboardingUseCase().execute(input);
  } catch (error) {
    if (error instanceof OnboardingRepositoryError) {
      console.error(`[onboarding] ${error.name}: ${error.message}`);

      return { kind: "unavailable", values };
    }

    throw error;
  }

  // redirect() lanza una excepción: se llama fuera del try/catch.
  if (outcome.kind === "completed") redirect(LOGIN_AFTER_ONBOARDING_PATH);
  if (outcome.kind === "no-link" || outcome.kind === "not-found") {
    redirect(INVALID_LINK_PATH);
  }
  if (outcome.kind === "expired") redirect(EXPIRED_LINK_PATH);
  if (outcome.kind === "capture-pending") redirect(ONBOARDING_PATH);

  switch (outcome.kind) {
    case "invalid-fields":
      return {
        kind: "invalid-input",
        fieldErrors: errorsFor(outcome.fields, "Revisa este dato."),
        values,
      };
    case "duplicate":
      return {
        kind: "invalid-input",
        fieldErrors: errorsFor(
          [outcome.field],
          `Ya existe un registro con ${DUPLICATE_LABEL[outcome.field]}.`,
        ),
        values,
      };
    case "password-rejected":
      return { kind: "password-rejected", values };
    case "already-registered":
      return { kind: "already-registered", values };
  }
}
