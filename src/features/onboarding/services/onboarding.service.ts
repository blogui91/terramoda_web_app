import type {
  AdditionalDataField,
  AdditionalDataValues,
} from "../schemas/additional-data.schema";

// Todas las llamadas pasan por /api/core/*, que next.config.ts reenvía al backend
// (así no hay CORS). Solo están reenviados los 4 endpoints que usamos.
const CORE = "/api/core";

// ---- Tipos --------------------------------------------------------------

export type OnboardingStep = "capture" | "provide_missing_data" | "login";
export type VerificationStatus =
  | "pending"
  | "approved"
  | "temporary_error"
  | "manual_review";

export interface OnboardingSession {
  employee?: { full_name?: string | null };
  next_step: OnboardingStep;
  verification_status: VerificationStatus;
}

export interface CaptureSession {
  interview_id: string;
  sdk_session_token: string;
}

interface Problem {
  missing_fields?: string[];
  invalid_fields?: string[];
  field?: string;
  next_step?: string;
  source?: string;
}

// El backend respondió con un estado de error: guardamos el código y el detalle.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: Problem = {},
  ) {
    super(`Error ${status}`);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${CORE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok)
    throw new ApiError(response.status, (data ?? {}) as Problem);

  return data as T;
}

// ---- Endpoints ----------------------------------------------------------

export function getSession(token: string) {
  return request<OnboardingSession>(
    `/onboarding/session/${encodeURIComponent(token)}`,
  );
}

// redirectUrl: a dónde regresa al empleado al terminar (el mismo enlace de onboarding).
export function startCapture(token: string, redirectUrl: string) {
  return request<CaptureSession>("/biometrics/start-session", {
    token,
    redirect_url: redirectUrl,
  });
}

export function finishCapture(token: string, interviewId: string) {
  return request<{ next_step: OnboardingStep }>("/biometrics/finish", {
    token,
    interview_id: interviewId,
  });
}

export function completeOnboarding(
  token: string,
  values: AdditionalDataValues,
) {
  return request<{ user_id: string }>(
    "/onboarding/complete",
    buildCompletePayload(token, values),
  );
}

// ---- Traducciones formulario <-> backend ---------------------------------

export function buildCompletePayload(token: string, v: AdditionalDataValues) {
  return {
    token,
    email: v.email,
    rfc: v.rfc,
    curp: v.curp,
    blood_type: v.bloodType,
    address: {
      street: v.street,
      exterior_number: v.exteriorNumber,
      ...(v.interiorNumber ? { interior_number: v.interiorNumber } : {}),
      neighborhood: v.neighborhood,
      postal_code: v.postalCode,
      municipality: v.municipality,
      state: v.state,
    },
    password: v.password,
  };
}

const FORM_FIELD_BY_CORE_NAME: Record<string, AdditionalDataField> = {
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

// Campos del formulario a los que apunta un error 400/409 del backend.
export function formFieldsFromProblem(problem: Problem): AdditionalDataField[] {
  const names = [
    ...(problem.missing_fields ?? []),
    ...(problem.invalid_fields ?? []),
    ...(problem.field ? [problem.field] : []),
  ];
  const fields = new Set<AdditionalDataField>();

  for (const name of names) {
    const field = Object.hasOwn(FORM_FIELD_BY_CORE_NAME, name)
      ? FORM_FIELD_BY_CORE_NAME[name]
      : undefined;

    if (field) fields.add(field);
  }

  return [...fields];
}
