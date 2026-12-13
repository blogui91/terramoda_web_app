import type { FinishCaptureOutcome } from "../dto/capture-outcomes";
import type { LinkTokenStore } from "../ports/link-token.store";
import type { OnboardingRepository } from "../ports/onboarding.repository";

// `onFinish` del SDK solo significa "el empleado terminó la captura", nunca
// "identidad aprobada": el resultado lo decide el servidor (webhook).
export class FinishCaptureUseCase {
  constructor(
    private readonly repository: OnboardingRepository,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(interviewId: string): Promise<FinishCaptureOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.repository.finishCapture(linkToken, interviewId);
  }
}
