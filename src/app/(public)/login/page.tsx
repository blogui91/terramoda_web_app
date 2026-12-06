import { LoginForm } from "@terramoda/features/auth/presentation/components/login-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  robots: { index: false },
};

export default function LoginPage() {
  return <LoginForm />;
}
