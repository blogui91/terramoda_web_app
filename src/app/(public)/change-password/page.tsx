import { ChangePasswordForm } from "@terramoda/features/auth/client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cambiar contraseña",
  robots: { index: false },
};

export default function ChangePasswordPage() {
  return <ChangePasswordForm />;
}
