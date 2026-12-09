"use client";

import { useRouter } from "next/navigation";
import { useSimulateCapture } from "../hooks/use-onboarding";
import type { VerificationStatus } from "../server/core";

const OPTIONS: { result: VerificationStatus; label: string }[] = [
  { result: "approved", label: "Simular verificación aprobada" },
  { result: "manual_review", label: "Simular revisión manual" },
  { result: "temporary_error", label: "Simular error temporal" },
  { result: "pending", label: "Simular resultado pendiente" },
];

// Sustituye al SDK de Incode SOLO en desarrollo (IDENTITY_PROVIDER=fake).
// El resultado lo decide el servidor/Core, no este botón.
export function FakeCapture() {
  const router = useRouter();
  const simulate = useSimulateCapture();

  function handleClick(result: VerificationStatus) {
    simulate.mutate(result, { onSuccess: () => router.replace("/onboarding") });
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Verificación de identidad</h1>
      <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-900">
        Modo simulación: solo desarrollo. En producción aquí se muestra la
        captura real de Incode.
      </p>

      <div className="flex flex-col gap-2">
        {OPTIONS.map(({ result, label }) => (
          <button
            key={result}
            type="button"
            disabled={simulate.isPending}
            onClick={() => handleClick(result)}
            className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>

      {simulate.isError && (
        <p role="alert">No fue posible simular la captura.</p>
      )}
    </main>
  );
}
