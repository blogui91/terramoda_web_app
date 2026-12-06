import { MfaForm } from "@terramoda/features/auth/client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verificación en dos pasos",
  robots: { index: false },
};

export default function MfaPage() {
  return <MfaForm />;
}
