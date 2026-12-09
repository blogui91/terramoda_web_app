"use client";

import { useActionState, useState } from "react";
import {
  type AcceptConsentActionResult,
  acceptConsentAction,
} from "../actions/accept-consent.action";

// Los guiones de avance del diseño: el consentimiento es el primero.
const TOTAL_STEPS = 6;

interface ConsentScreenProps {
  readonly organizationName: string | null;
  readonly employeeNumber: string | null;
}

// Primera pantalla al abrir la liga: confirma a qué organización se vincula el
// empleado y recaba la aceptación del aviso de privacidad. El botón solo se habilita
// con la casilla marcada; la acción vuelve a exigirlo en el servidor.
export function ConsentScreen({
  organizationName,
  employeeNumber,
}: ConsentScreenProps) {
  const [accepted, setAccepted] = useState(false);
  const [result, formAction, pending] = useActionState<
    AcceptConsentActionResult | null,
    FormData
  >(acceptConsentAction, null);

  return (
    <main className="min-h-dvh bg-[#c0c0c0] text-slate-600">
      <form
        action={formAction}
        className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 py-8"
      >
        <header className="flex items-center justify-between">
          <span className="text-lg font-semibold tracking-tight">
            Terramoda
          </span>
          <ol className="flex gap-1.5" aria-label={`Paso 1 de ${TOTAL_STEPS}`}>
            {Array.from({ length: TOTAL_STEPS }, (_, index) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: lista fija, nunca se reordena
                key={index}
                aria-current={index === 0 ? "step" : undefined}
                className={`h-1 w-4 rounded-full ${
                  index === 0 ? "bg-slate-100" : "bg-slate-600"
                }`}
              />
            ))}
          </ol>
        </header>

        <h1 className="text-3xl font-bold leading-tight tracking-tight">
          Te vinculas con tu{" "}
          <span className="text-[#8aa5c0]">organización</span>
        </h1>

        <section
          aria-label="Organización"
          className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-4"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {organizationName ?? "Tu organización"}
            </p>
            {employeeNumber !== null && (
              <p className="text-sm text-slate-400">
                Empleado No. {employeeNumber}
              </p>
            )}
          </div>
          <span className="shrink-0 rounded-md bg-emerald-900/60 px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            Vinculado
          </span>
        </section>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="accepted"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-1 size-5 shrink-0 accent-emerald-500"
          />
          <span>
            Leí el aviso de privacidad y autorizo el tratamiento de mis datos
            personales, incluidos los biométricos, para generar mi identidad
            digital.
          </span>
        </label>

        <p className="text-sm text-slate-400">
          Tus datos se tratan conforme a la LFPDPPP.
        </p>

        <div className="mt-auto space-y-3 pt-8">
          {result?.kind === "unavailable" && (
            <p role="alert" className="text-sm text-red-300">
              No fue posible registrar tu aceptación. Intenta de nuevo.
            </p>
          )}
          {result?.kind === "not-accepted" && (
            <p role="alert" className="text-sm text-red-300">
              Marca la casilla para continuar.
            </p>
          )}
          <button
            type="submit"
            disabled={!accepted || pending}
            className="w-full rounded-2xl bg-[#8aa5c0] px-6 py-4 text-base font-semibold text-slate-900 transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Registrando…" : "Acepto y continúo"}
          </button>
        </div>
      </form>
    </main>
  );
}
