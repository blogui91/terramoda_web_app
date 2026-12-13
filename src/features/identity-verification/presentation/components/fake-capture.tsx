"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createCaptureServices } from "../../composition.client";
import type { VerificationStatus } from "../../domain/onboarding-session";

const OPTIONS: ReadonlyArray<{
  readonly result: VerificationStatus;
  readonly label: string;
}> = [
  { result: "approved", label: "Simular verificación aprobada" },
  { result: "manual-review", label: "Simular revisión manual" },
  { result: "temporary-error", label: "Simular error temporal" },
  { result: "pending", label: "Simular resultado pendiente" },
];

// Sustituye al SDK de Incode SOLO en desarrollo (IDENTITY_PROVIDER=fake). El resultado
// lo decide el servidor (webhook), no este botón.
export function FakeCapture() {
  const router = useRouter();
  const [pending, setPending] = useState<VerificationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSimulate(result: VerificationStatus) {
    setPending(result);
    setError(null);

    try {
      await createCaptureServices().simulate(result);

      router.replace("/onboarding");
    } catch {
      setError("No fue posible simular la captura.");
      setPending(null);
    }
  }

  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Verificación de identidad</h1>

      <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-900">
        Modo simulación: solo desarrollo. En producción aquí se muestra la
        captura real de Incode.
      </p>

      <div className="flex flex-col gap-2">
        {OPTIONS.map((option) => (
          <button
            key={option.result}
            type="button"
            disabled={pending !== null}
            onClick={() => void handleSimulate(option.result)}
            className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {pending === option.result ? "Simulando..." : option.label}
          </button>
        ))}
      </div>

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
