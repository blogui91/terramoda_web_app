import { IncodeVerification } from "@terramoda/features/identity-verification/client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verificación de identidad",
  description: "Proceso de verificación de identidad",
};

export default function VerifyIdentityPage() {
  return <IncodeVerification />;
}
