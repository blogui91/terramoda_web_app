import {
  CaptureGate,
  FakeCapture,
  IncodeCapture,
} from "@terramoda/features/identity-verification/client";
import {
  getCaptureProvider,
  requireOnboardingStep,
} from "@terramoda/features/identity-verification/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verificación de identidad",
  robots: { index: false },
};

export default async function CapturePage() {
  await requireOnboardingStep("capture");

  return (
    <CaptureGate>
      {getCaptureProvider() === "fake" ? <FakeCapture /> : <IncodeCapture />}
    </CaptureGate>
  );
}
