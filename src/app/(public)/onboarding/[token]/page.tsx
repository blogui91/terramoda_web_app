import { OnboardingFlow } from "@terramoda/features/onboarding/components/onboarding-flow";

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return <OnboardingFlow token={token} />;
}
