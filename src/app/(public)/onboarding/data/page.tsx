import { AdditionalDataForm } from "@terramoda/features/onboarding/components/additional-data-form";
import { requireStep } from "@terramoda/features/onboarding/server/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Completa tu registro" };

export default async function DataPage() {
  const session = await requireStep("provide_missing_data");

  return (
    <AdditionalDataForm
      fullName={session.fullName}
      verificationStatus={session.verificationStatus}
    />
  );
}
