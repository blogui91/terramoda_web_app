import "server-only";

import type { CaptureSimulator } from "../../application/ports/capture.simulator";
import type { FinishCaptureResult } from "../../domain/capture-result";
import type { VerificationStatus } from "../../domain/onboarding-session";
import { postJson } from "./terramoda-core.http";
import { toCoreVerificationStatus } from "./terramoda-core.mapper";
import { toFinishCaptureResult } from "./terramoda-core-onboarding.repository";

// SOLO DESARROLLO. Usa `/__dev/capture` del Core simulado, que no existe en el servidor real.
// Hace lo que haría el flujo real: inicia la verificación, termina la captura y entrega el
// resultado como webhook (el navegador nunca decide el resultado).
export class TerramodaCoreCaptureSimulator implements CaptureSimulator {
  async simulate(
    linkToken: string,
    result: VerificationStatus,
  ): Promise<FinishCaptureResult> {
    const response = await postJson("/__dev/capture", {
      token: linkToken,
      result: toCoreVerificationStatus(result),
      delay_ms: 0,
    });

    return toFinishCaptureResult(response);
  }
}
