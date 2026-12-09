import "server-only";

import { z } from "zod";
import type {
  AdditionalDataField,
  AdditionalDataValues,
} from "../schemas/additional-data.schema";

// ÚNICO archivo que habla con Terramoda Core. Si el Core real cambia nombres de
// rutas o de campos (interviewId, /biometrics/session, ...), se arregla SOLO aquí.
// Nada de este archivo llega al navegador (por "server-only").

// ---- Tipos que usa el resto de la app -----------------------------------

export type OnboardingStep =
  | "consent"
  | "capture"
  | "provide_missing_data"
  | "login";

export type VerificationStatus =
  | "pending"
  | "approved"
  | "temporary_error"
  | "manual_review";

export interface OnboardingSession {
  fullName: string | null;
  employeeNumber: string | null;
  organizationName: string | null;
  nextStep: OnboardingStep;
  verificationStatus: VerificationStatus;
}

// Detalle que Core manda en un 400/409.
interface Problem {
  missing_fields?: string[];
  invalid_fields?: string[];
  field?: string;
  next_step?: string;
  source?: string;
}

// Todas las funciones devuelven esto en vez de lanzar errores:
//  - ok: true  -> data
//  - ok: false -> status HTTP de Core (404 liga desconocida, 410 vencida, 409...)
//                 status 0 = no se pudo hablar con Core (caído, timeout, mala respuesta)
export type CoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; problem: Problem };

// ---- Cómo se llama a Core -----------------------------------------------

// Prefijo de la API de Core. Si cambia (p. ej. /api/v2), se cambia aquí.
const API = "/api/v1";

async function callCore(
  path: string,
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  const baseUrl = process.env.TERRAMODA_CORE_URL?.replace(/\/$/, "");

  if (!baseUrl) {
    console.error("[onboarding] Falta TERRAMODA_CORE_URL");

    return { status: 0, json: null };
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    return {
      status: response.status,
      json: await response.json().catch(() => null),
    };
  } catch (error) {
    console.error(
      `[onboarding] No se pudo contactar a Core (${path}):`,
      error instanceof Error ? error.name : "error",
    );

    return { status: 0, json: null };
  }
}

// Llama a Core y valida la forma de la respuesta exitosa con zod.
async function ask<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
): Promise<CoreResult<T>> {
  const { status, json } = await callCore(path, body);

  if (status >= 200 && status < 300) {
    const parsed = schema.safeParse(json);

    if (parsed.success) return { ok: true, data: parsed.data };

    console.error(`[onboarding] Respuesta inesperada de Core (${path})`);

    return { ok: false, status: 0, problem: {} };
  }

  const problem = z
    .object({
      missing_fields: z.array(z.string()).optional(),
      invalid_fields: z.array(z.string()).optional(),
      field: z.string().optional(),
      next_step: z.string().optional(),
      source: z.string().optional(),
    })
    .safeParse(json);

  return { ok: false, status, problem: problem.success ? problem.data : {} };
}

// ---- Endpoints ----------------------------------------------------------

const sessionSchema = z.object({
  employee: z
    .object({
      full_name: z.string().nullish(),
      employee_number: z.string().nullish(),
    })
    .optional(),
  organization: z.object({ name: z.string().nullish() }).optional(),
  next_step: z.enum(["consent", "capture", "provide_missing_data", "login"]),
  verification_status: z
    .enum(["pending", "approved", "temporary_error", "manual_review"])
    .default("pending"),
});

// ¿Sirve la liga y en qué paso va el empleado?
export async function getSession(
  token: string,
): Promise<CoreResult<OnboardingSession>> {
  const result = await ask(
    `${API}/onboarding/session/${encodeURIComponent(token)}`,
    undefined,
    sessionSchema,
  );

  if (!result.ok) return result;

  const { data } = result;

  return {
    ok: true,
    data: {
      fullName: data.employee?.full_name ?? null,
      employeeNumber: data.employee?.employee_number ?? null,
      organizationName: data.organization?.name ?? null,
      nextStep: data.next_step,
      verificationStatus: data.verification_status,
    },
  };
}

const anyBody = z.unknown();

// El empleado aceptó el aviso de privacidad (Core lo trata como idempotente).
export function acceptConsent(token: string) {
  return ask(`${API}/onboarding/consent`, { token }, anyBody);
}

// Core entrega la sesión del SDK de Incode. Aceptamos snake_case (simulador) y
// camelCase (el Core real, según lo que dice el equipo): aquí se unifica.
const captureSessionSchema = z
  .object({
    interview_id: z.string().min(1).optional(),
    interviewId: z.string().min(1).optional(),
    sdk_session_token: z.string().min(1).optional(),
    token: z.string().min(1).optional(),
  })
  .transform((raw, ctx) => {
    const interviewId = raw.interview_id ?? raw.interviewId;
    const sdkToken = raw.sdk_session_token ?? raw.token;

    if (!interviewId || !sdkToken) {
      ctx.addIssue({ code: "custom", message: "Faltan datos de la sesión" });

      return z.NEVER;
    }

    return { interviewId, sdkToken };
  });

export function startCapture(token: string) {
  return ask(
    `${API}/biometrics/start-session`,
    // redirect_url es una SUPOSICIÓN del nombre; es la liga a la que vuelve el empleado.
    { token, redirect_url: onboardingLink(token) },
    captureSessionSchema,
  );
}

const finishSchema = z.object({ next_step: sessionSchema.shape.next_step });

// El SDK de Incode terminó: avisamos a Core.
export function finishCapture(token: string, interviewId: string) {
  return ask(
    `${API}/biometrics/finish`,
    { token, interview_id: interviewId },
    finishSchema,
  );
}

// SOLO DESARROLLO (simulador de Core): hace la captura completa con un resultado dado.
export function simulateCapture(token: string, result: VerificationStatus) {
  return ask(
    "/__dev/capture", // el simulador lo expone fuera de /api/v1
    { token, result, delay_ms: 0 },
    anyBody,
  );
}

export function completeOnboarding(
  token: string,
  values: AdditionalDataValues,
) {
  return ask(
    `${API}/onboarding/complete`,
    {
      token,
      email: values.email,
      rfc: values.rfc,
      curp: values.curp,
      blood_type: values.bloodType,
      address: {
        street: values.street,
        exterior_number: values.exteriorNumber,
        ...(values.interiorNumber
          ? { interior_number: values.interiorNumber }
          : {}),
        neighborhood: values.neighborhood,
        postal_code: values.postalCode,
        municipality: values.municipality,
        state: values.state,
      },
      password: values.password,
    },
    anyBody,
  );
}

// ---- Ayudas de traducción -----------------------------------------------

// La liga del correo (también es la que se muestra como QR).
export function onboardingLink(token: string): string {
  const origin = process.env.ONBOARDING_APP_URL?.replace(/\/$/, "") ?? "";

  return `${origin}/onboarding/${encodeURIComponent(token)}`;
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

// A qué campos del formulario apunta un error 400/409 de Core.
export function formFieldsFromProblem(problem: Problem): AdditionalDataField[] {
  const names = [
    ...(problem.missing_fields ?? []),
    ...(problem.invalid_fields ?? []),
    ...(problem.field ? [problem.field] : []),
  ];
  const fields = new Set<AdditionalDataField>();

  for (const name of names) {
    if (Object.hasOwn(FORM_FIELD_BY_CORE_NAME, name)) {
      fields.add(FORM_FIELD_BY_CORE_NAME[name] as AdditionalDataField);
    }
  }

  return [...fields];
}
