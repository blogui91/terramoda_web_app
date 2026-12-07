import { OnboardingProviders } from "@terramoda/features/onboarding/components/onboarding-providers";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@incodetech/web/themes/light.css";
import "@incodetech/web/base.css";
import "@incodetech/web/flow/styles.css";

// La URL lleva el token de la liga: que ningún buscador la indexe.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <OnboardingProviders>{children}</OnboardingProviders>;
}
