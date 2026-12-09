import { ConsentScreen } from "@terramoda/features/identity-verification/client";
import { requireOnboardingStep } from "@terramoda/features/identity-verification/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  robots: { index: false },
};

export default async function ConsentPage() {
  const session = await requireOnboardingStep("consent");

  return (
    <ConsentScreen
      organizationName={session.organizationName}
      employeeNumber={session.employeeNumber}
    />
  );
}
