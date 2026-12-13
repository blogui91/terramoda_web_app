import "server-only";

import { AcceptConsentUseCase } from "./application/use-cases/accept-consent.use-case";
import { CompleteOnboardingUseCase } from "./application/use-cases/complete-onboarding.use-case";
import { FinishCaptureUseCase } from "./application/use-cases/finish-capture.use-case";
import { GetHandoffLinkUseCase } from "./application/use-cases/get-handoff-link.use-case";
import { OpenLinkUseCase } from "./application/use-cases/open-link.use-case";
import { ReadOnboardingStateUseCase } from "./application/use-cases/read-onboarding-state.use-case";
import { SimulateCaptureUseCase } from "./application/use-cases/simulate-capture.use-case";
import { StartCaptureUseCase } from "./application/use-cases/start-capture.use-case";
import { getAppOrigin } from "./infrastructure/app/app-origin.config";
import { isFakeCaptureEnabled } from "./infrastructure/capture/capture-provider.config";
import { CookieLinkTokenStore } from "./infrastructure/cookies/cookie-link-token.store";
import { getNextCookieJar } from "./infrastructure/cookies/next-cookie.jar";
import { TerramodaCoreCaptureSimulator } from "./infrastructure/terramoda-core/terramoda-core-capture.simulator";
import { TerramodaCoreOnboardingRepository } from "./infrastructure/terramoda-core/terramoda-core-onboarding.repository";

const links = () => new CookieLinkTokenStore(getNextCookieJar);

export function createOpenLinkUseCase(): OpenLinkUseCase {
  return new OpenLinkUseCase(new TerramodaCoreOnboardingRepository(), links());
}

export function createAcceptConsentUseCase(): AcceptConsentUseCase {
  return new AcceptConsentUseCase(
    new TerramodaCoreOnboardingRepository(),
    links(),
  );
}

export function createReadOnboardingStateUseCase(): ReadOnboardingStateUseCase {
  return new ReadOnboardingStateUseCase(
    new TerramodaCoreOnboardingRepository(),
    links(),
  );
}

export function createGetHandoffLinkUseCase(): GetHandoffLinkUseCase {
  return new GetHandoffLinkUseCase(links(), getAppOrigin());
}

export function createStartCaptureUseCase(): StartCaptureUseCase {
  return new StartCaptureUseCase(
    new TerramodaCoreOnboardingRepository(),
    links(),
    getAppOrigin(),
  );
}

export function createFinishCaptureUseCase(): FinishCaptureUseCase {
  return new FinishCaptureUseCase(
    new TerramodaCoreOnboardingRepository(),
    links(),
  );
}

export function createCompleteOnboardingUseCase(): CompleteOnboardingUseCase {
  return new CompleteOnboardingUseCase(
    new TerramodaCoreOnboardingRepository(),
    links(),
  );
}

// Solo desarrollo con IDENTITY_PROVIDER=fake; nunca en producción.
export function isCaptureSimulatorEnabled(): boolean {
  return isFakeCaptureEnabled();
}

// El simulador solo se puede construir con el adaptador falso habilitado.
export function createSimulateCaptureUseCase(): SimulateCaptureUseCase {
  if (!isCaptureSimulatorEnabled()) {
    throw new Error("El simulador de captura no está habilitado");
  }

  return new SimulateCaptureUseCase(
    new TerramodaCoreCaptureSimulator(),
    links(),
  );
}
