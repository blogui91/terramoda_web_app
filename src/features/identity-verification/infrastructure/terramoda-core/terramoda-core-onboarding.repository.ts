import "server-only";

import type { OnboardingRepository } from "../../application/ports/onboarding.repository";
import type { CompleteOnboardingInput } from "../../domain/additional-data";
import type {
  FinishCaptureResult,
  StartCaptureResult,
} from "../../domain/capture-result";
import type { CompleteOnboardingResult } from "../../domain/complete-onboarding-result";
import type { AcceptConsentResult } from "../../domain/consent-result";
import type { LinkLookupResult } from "../../domain/link-lookup-result";
import {
  apiPath,
  getJson,
  invalidBody,
  postJson,
  readJson,
  readProblem,
  unexpectedStatus,
} from "./terramoda-core.http";
import {
  isDuplicateField,
  toCompletePayload,
  toOnboardingFields,
  toOnboardingSession,
  toOnboardingStep,
} from "./terramoda-core.mapper";
import {
  captureProgressBodySchema,
  completeBodySchema,
  sessionBodySchema,
  startCaptureBodySchema,
} from "./terramoda-core.schemas";

export class TerramodaCoreOnboardingRepository implements OnboardingRepository {
  async lookupLink(linkToken: string): Promise<LinkLookupResult> {
    const response = await getJson(
      apiPath(`onboarding/session/${encodeURIComponent(linkToken)}`),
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

  async acceptConsent(linkToken: string): Promise<AcceptConsentResult> {
    const response = await postJson(apiPath("onboarding/consent"), {
      token: linkToken,
    });

    switch (response.status) {
      case 200:
      case 201:
      case 204:
        return { kind: "accepted" };
      case 404:
        return { kind: "not-found" };
      case 409:
        return { kind: "conflict" };
      case 410:
        return { kind: "expired" };
      default:
        throw unexpectedStatus(response.status);
    }
  }

  async startCapture(
    linkToken: string,
    redirectUrl: string,
  ): Promise<StartCaptureResult> {
    const response = await postJson(apiPath("biometrics/start-session"), {
      token: linkToken,
      redirect_url: redirectUrl,
    });

    switch (response.status) {
      case 200: {
        const parsed = startCaptureBodySchema.safeParse(
          await readJson(response),
        );

        if (!parsed.success) throw invalidBody(parsed.error);

        return {
          kind: "started",
          session: {
            sdkToken: parsed.data.sdk_session_token,
            interviewId: parsed.data.interview_id,
          },
        };
      }
      case 404:
        return { kind: "not-found" };
      case 409:
        return { kind: "already-completed" };
      case 410:
        return { kind: "expired" };
      default:
        throw unexpectedStatus(response.status);
    }
  }

  async finishCapture(
    linkToken: string,
    interviewId: string,
  ): Promise<FinishCaptureResult> {
    const response = await postJson(apiPath("biometrics/finish"), {
      token: linkToken,
      interview_id: interviewId,
    });

    return toFinishCaptureResult(response);
  }

  async complete(
    linkToken: string,
    input: CompleteOnboardingInput,
  ): Promise<CompleteOnboardingResult> {
    const response = await postJson(
      apiPath("onboarding/complete"),
      toCompletePayload(linkToken, input),
    );

    switch (response.status) {
      case 200:
      case 201: {
        const parsed = completeBodySchema.safeParse(await readJson(response));

        if (!parsed.success) throw invalidBody(parsed.error);

        return { kind: "completed" };
      }
      case 400: {
        const problem = await readProblem(response);

        // Ecomoda rechazó la contraseña (o el registro) y Core lo propagó.
        if (problem.source === "ecomoda-auth") {
          return { kind: "password-rejected" };
        }

        const fields = toOnboardingFields([
          ...(problem.missing_fields ?? []),
          ...(problem.invalid_fields ?? []),
        ]);

        if (fields.length > 0) return { kind: "invalid-fields", fields };

        throw unexpectedStatus(400);
      }
      case 404:
        return { kind: "not-found" };
      case 409: {
        const problem = await readProblem(response);

        if (isDuplicateField(problem.field)) {
          return { kind: "duplicate", field: problem.field };
        }

        if (problem.next_step === "capture") return { kind: "capture-pending" };

        if (problem.source === "ecomoda-auth") {
          return { kind: "already-registered" };
        }

        throw unexpectedStatus(409);
      }
      case 410:
        return { kind: "expired" };
      default:
        throw unexpectedStatus(response.status);
    }
  }
}

// Compartido con el simulador de captura: ambas rutas devuelven el mismo avance.
export async function toFinishCaptureResult(
  response: Response,
): Promise<FinishCaptureResult> {
  switch (response.status) {
    case 200: {
      const parsed = captureProgressBodySchema.safeParse(
        await readJson(response),
      );

      if (!parsed.success) throw invalidBody(parsed.error);

      return {
        kind: "finished",
        nextStep: toOnboardingStep(parsed.data.next_step),
      };
    }
    case 404:
      return { kind: "not-found" };
    case 409:
      return { kind: "conflict" };
    case 410:
      return { kind: "expired" };
    default:
      throw unexpectedStatus(response.status);
  }
}
