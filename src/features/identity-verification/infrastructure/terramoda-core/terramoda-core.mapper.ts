import type { z } from "zod";
import type {
  CompleteOnboardingInput,
  OnboardingField,
} from "../../domain/additional-data";
import type { DuplicateField } from "../../domain/complete-onboarding-result";
import type {
  OnboardingSession,
  OnboardingStep,
  VerificationStatus,
} from "../../domain/onboarding-session";
import type {
  CoreNextStep,
  CoreVerificationStatus,
  sessionBodySchema,
} from "./terramoda-core.schemas";

type SessionBody = z.infer<typeof sessionBodySchema>;

const stepByCoreStep: Record<CoreNextStep, OnboardingStep> = {
  consent: "consent",
  capture: "capture",
  provide_missing_data: "additional-data",
  login: "login",
};

const verificationByCoreStatus: Record<
  CoreVerificationStatus,
  VerificationStatus
> = {
  pending: "pending",
  approved: "approved",
  temporary_error: "temporary-error",
  manual_review: "manual-review",
};

const coreStatusByVerification: Record<
  VerificationStatus,
  CoreVerificationStatus
> = {
  pending: "pending",
  approved: "approved",
  "temporary-error": "temporary_error",
  "manual-review": "manual_review",
};

const fieldByCoreName: Readonly<Record<string, OnboardingField>> = {
  email: "email",
  rfc: "rfc",
  curp: "curp",
  blood_type: "bloodType",
  "address.street": "street",
  "address.exterior_number": "exteriorNumber",
  "address.interior_number": "interiorNumber",
  "address.neighborhood": "neighborhood",
  "address.postal_code": "postalCode",
  "address.municipality": "municipality",
  "address.state": "state",
  password: "password",
};

const DUPLICATE_FIELDS: readonly string[] = ["email", "rfc", "curp"];

export function toOnboardingStep(step: CoreNextStep): OnboardingStep {
  return stepByCoreStep[step];
}

export function toOnboardingSession(body: SessionBody): OnboardingSession {
  return {
    fullName: body.employee?.full_name ?? null,
    organizationName: body.organization?.name ?? null,
    employeeNumber: body.employee?.employee_number ?? null,
    nextStep: toOnboardingStep(body.next_step),
    verificationStatus: verificationByCoreStatus[body.verification_status],
  };
}

export function toCoreVerificationStatus(
  status: VerificationStatus,
): CoreVerificationStatus {
  return coreStatusByVerification[status];
}

// Traduce los nombres de campo de Core a los del formulario; ignora los que no conoce.
export function toOnboardingFields(
  coreNames: readonly string[],
): OnboardingField[] {
  const fields = new Set<OnboardingField>();

  for (const name of coreNames) {
    if (Object.hasOwn(fieldByCoreName, name)) {
      const field = fieldByCoreName[name];

      if (field) fields.add(field);
    }
  }

  return [...fields];
}

export function isDuplicateField(
  value: string | undefined,
): value is DuplicateField {
  return value !== undefined && DUPLICATE_FIELDS.includes(value);
}

export function toCompletePayload(
  linkToken: string,
  input: CompleteOnboardingInput,
) {
  const { data } = input;

  return {
    token: linkToken,
    email: data.email,
    rfc: data.rfc,
    curp: data.curp,
    blood_type: data.bloodType,
    address: {
      street: data.address.street,
      exterior_number: data.address.exteriorNumber,
      ...(data.address.interiorNumber
        ? { interior_number: data.address.interiorNumber }
        : {}),
      neighborhood: data.address.neighborhood,
      postal_code: data.address.postalCode,
      municipality: data.address.municipality,
      state: data.address.state,
    },
    password: input.password,
  };
}
