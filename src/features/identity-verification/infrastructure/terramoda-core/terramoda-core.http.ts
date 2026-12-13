import "server-only";

import type { z } from "zod";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { getTerramodaCoreConfig } from "./terramoda-core.config";
import { problemBodySchema } from "./terramoda-core.schemas";

const TIMEOUT_MS = 10_000;

// El prefijo de la API de Core vive aquí y solo aquí.
export const apiPath = (path: string) => `/api/v1/${path}`;

export function getJson(path: string): Promise<Response> {
  return request(path, { method: "GET" });
}

export function postJson(path: string, body: unknown): Promise<Response> {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const { baseUrl } = getTerramodaCoreConfig();

  try {
    return await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...init.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new OnboardingRepositoryError(
      "No fue posible contactar el servicio de onboarding",
      { cause: error },
    );
  }
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    throw new OnboardingRepositoryError(
      "El servicio de onboarding devolvió una respuesta que no es JSON",
      { cause: error },
    );
  }
}

// Lee el detalle de un error 400/409 sin fallar si el cuerpo no es el esperado.
export async function readProblem(
  response: Response,
): Promise<z.infer<typeof problemBodySchema>> {
  try {
    const parsed = problemBodySchema.safeParse(await response.json());

    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function unexpectedStatus(status: number): OnboardingRepositoryError {
  return new OnboardingRepositoryError(
    `El servicio de onboarding respondió ${status}`,
  );
}

export function invalidBody(error: z.ZodError): OnboardingRepositoryError {
  const fields = error.issues
    .map((issue) => issue.path.join(".") || "(raíz)")
    .join(", ");

  return new OnboardingRepositoryError(
    `Respuesta inesperada del servicio de onboarding. Campos inválidos: ${fields}`,
  );
}
