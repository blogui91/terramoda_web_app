"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  type VerifyMfaActionResult,
  verifyMfaAction,
} from "../actions/verify-mfa.action";

function messageFor(result: VerifyMfaActionResult | null): string | null {
  if (!result) return null;

  switch (result.kind) {
    case "invalid-input":
      return "Ingresa los 6 dígitos de tu app o un código de respaldo.";
    case "invalid-code":
      return "Código incorrecto o vencido. Si el problema continúa, vuelve a iniciar sesión.";
    case "rate-limited":
      return result.retryAfterSeconds
        ? `Demasiados intentos. Espera ${result.retryAfterSeconds} segundos.`
        : "Demasiados intentos. Espera un momento.";
    case "unavailable":
      return "El servicio no está disponible. Inténtalo de nuevo.";
    case "password-change-required":
      return "Debes cambiar tu contraseña temporal.";
    case "authenticated":
    case "no-challenge":
      return null;
  }
}

export function MfaForm() {
  const [result, formAction, isPending] = useActionState(verifyMfaAction, null);
  const message = messageFor(result);

  return (
    <form action={formAction} className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Verificación en dos pasos</h1>

      <div className="space-y-1">
        <label htmlFor="code" className="text-sm font-medium">
          Código de verificación
        </label>
        <input
          id="code"
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={32}
          required
          aria-invalid={result?.kind === "invalid-input"}
          className="w-full rounded-md border px-3 py-2"
        />
        <p className="text-sm text-zinc-600">
          Usa el código de 6 dígitos de tu app o un código de respaldo.
        </p>
      </div>

      {message && (
        <p role="alert" className="text-sm">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Verificando..." : "Verificar"}
      </button>

      <p className="text-sm">
        <Link href="/login" className="underline">
          Volver a iniciar sesión
        </Link>
      </p>
    </form>
  );
}
