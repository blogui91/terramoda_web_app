import {
  FakeCapture,
  IncodeCapture,
} from "@terramoda/features/onboarding/client";
import {
  getCaptureProvider,
  requireOnboardingStep,
} from "@terramoda/features/onboarding/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verificación de identidad",
  robots: { index: false },
};

export default async function CapturePage() {
  await requireOnboardingStep("capture");

  return getCaptureProvider() === "fake" ? <FakeCapture /> : <IncodeCapture />;
}
