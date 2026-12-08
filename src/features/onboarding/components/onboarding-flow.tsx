"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useOnboardingSession } from "../hooks/use-onboarding";
import { ApiError } from "../services/onboarding.service";
import { AdditionalDataForm } from "./additional-data-form";
import { CaptureGate } from "./capture-gate";

const LOGIN_URL = "/login?notice=onboarding-completed";

// Decide qué mostrar según el paso que reporta el backend.
export function OnboardingFlow({ token }: { token: string }) {
  const router = useRouter();
  const session = useOnboardingSession(token);
  const step = session.data?.next_step;

  useEffect(() => {
    if (step === "login") router.replace(LOGIN_URL);
  }, [step, router]);

  if (session.isPending) {
    return <Message>Cargando…</Message>;
  }

  // Con datos previos (la pantalla de escritorio sigue consultando) un fallo de red
  // no debe tirar la pantalla; solo el primer fallo muestra el error.
  if (session.isError && !session.data) {
    const status = session.error instanceof ApiError ? session.error.status : 0;

    if (status === 404) {
      return (
        <Message title="Liga no válida">
          Pide una nueva liga a tu empresa.
        </Message>
      );
    }
    if (status === 410) {
      return (
        <Message title="Liga vencida">
          Pide una nueva liga a tu empresa.
        </Message>
      );
    }

    return (
      <Message title="Servicio no disponible">
        Intenta de nuevo en unos minutos.
      </Message>
    );
  }

  const { data } = session;

  if (data.next_step === "capture") return <CaptureGate token={token} />;

  if (data.next_step === "provide_missing_data") {
    return (
      <AdditionalDataForm
        token={token}
        fullName={data.employee?.full_name ?? null}
        verificationStatus={data.verification_status}
      />
    );
  }

  return <Message>Redirigiendo…</Message>;
}

function Message({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto max-w-lg space-y-2 p-6">
      {title && <h1 className="text-2xl font-semibold">{title}</h1>}
      <p>{children}</p>
    </main>
  );
}
