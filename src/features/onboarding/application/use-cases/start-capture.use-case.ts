import { buildHandoffLink } from "../../domain/handoff-link";
import type { StartCaptureOutcome } from "../dto/capture-outcomes";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

export class StartCaptureUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
    private readonly appOrigin: string,
  ) {}

  async execute(): Promise<StartCaptureOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    // Al terminar la captura se regresa al empleado a su liga. La arma el servidor
    // con el origen configurado: el navegador no decide a dónde se redirige.
    const redirectUrl = buildHandoffLink(this.appOrigin, linkToken);

    if (redirectUrl === null) return { kind: "no-link" };

    return this.gateway.startCapture(linkToken, redirectUrl);
  }
}
