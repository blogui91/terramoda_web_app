import { resolveOnboardingDestination } from "@terramoda/features/identity-verification/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Registro",
  robots: { index: false },
};

// Punto de decisión: según lo que diga Core (next_step), lleva al empleado a la
// pantalla que le toca. No muestra nada por sí misma.
export default async function OnboardingPage() {
  redirect(await resolveOnboardingDestination());
}
