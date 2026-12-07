import { AdditionalDataForm } from "@terramoda/features/onboarding/client";
import {
  requireOnboardingStep,
  verificationNotice,
} from "@terramoda/features/onboarding/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Termina tu registro",
  robots: { index: false },
};

export default async function AdditionalDataPage() {
  const session = await requireOnboardingStep("additional-data");

  return (
    <AdditionalDataForm
      fullName={session.fullName}
      verificationNotice={verificationNotice(session.verificationStatus)}
    />
  );
}
