import { CaptureGate } from "@terramoda/features/onboarding/components/capture-gate";
import { HandoffQr } from "@terramoda/features/onboarding/components/handoff-qr";
import { captureProvider } from "@terramoda/features/onboarding/server/capture-provider";
import { requireStep } from "@terramoda/features/onboarding/server/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Verificación de identidad" };

export default async function CapturePage() {
  await requireStep("capture");

  // El QR se dibuja AQUÍ, en el servidor, porque contiene la liga con el token.
  // Al navegador solo llega el dibujo (un SVG), no el texto de la liga.
  return <CaptureGate provider={captureProvider()} qr={<HandoffQr />} />;
}
