import { LoginForm } from "@terramoda/features/auth/client";
import { loginNoticeMessage } from "@terramoda/features/auth/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  robots: { index: false },
};

type LoginPageProps = {
  searchParams: Promise<{ notice?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { notice } = await searchParams;

  return <LoginForm notice={loginNoticeMessage(notice)} />;
}
