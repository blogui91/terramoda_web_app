import "server-only";

import type { z } from "zod";
import { OnboardingGatewayError } from "../../application/errors/onboarding-gateway-error";
import type { OnboardingGateway } from "../../application/ports/onboarding-gateway";
import type { LinkLookupResult } from "../../domain/link-lookup-result";
import { getTerramodaCoreConfig } from "./terramoda-core.config";
import { toOnboardingSession } from "./terramoda-core.mapper";
import { sessionBodySchema } from "./terramoda-core.schemas";

export class TerramodaCoreOnboardingGateway implements OnboardingGateway {
  async lookupLink(linkToken: string): Promise<LinkLookupResult> {
    const response = await getJson(
      `onboarding/session/${encodeURIComponent(linkToken)}`,
    );

    switch (response.status) {
      case 200: {
        const parsed = sessionBodySchema.safeParse(await readJson(response));

        if (!parsed.success) throw invalidBody(parsed.error);

        return { kind: "valid", session: toOnboardingSession(parsed.data) };
      }
      case 404:
        return { kind: "not-found" };
      case 410:
        return { kind: "expired" };
      default:
        throw unexpectedStatus(response.status);
    }
  }
}

async function getJson(path: string): Promise<Response> {
  const { baseUrl } = getTerramodaCoreConfig();

  try {
    return await fetch(`${baseUrl}/api/v1/${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new OnboardingGatewayError(
      "No fue posible contactar el servicio de onboarding",
      { cause: error },
    );
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    throw new OnboardingGatewayError(
      "El servicio de onboarding devolvió una respuesta que no es JSON",
      { cause: error },
    );
  }
}

function unexpectedStatus(status: number): OnboardingGatewayError {
  return new OnboardingGatewayError(
    `El servicio de onboarding respondió ${status}`,
  );
}

function invalidBody(error: z.ZodError): OnboardingGatewayError {
  const fields = error.issues
    .map((issue) => issue.path.join(".") || "(raíz)")
    .join(", ");

  return new OnboardingGatewayError(
    `Respuesta inesperada del servicio de onboarding. Campos inválidos: ${fields}`,
  );
}
