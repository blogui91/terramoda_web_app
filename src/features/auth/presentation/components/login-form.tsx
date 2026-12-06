"use client";

import { useActionState } from "react";
import { type LoginActionResult, loginAction } from "../actions/login.action";

type FieldErrors = Partial<Record<"phone" | "password" | "portal", string[]>>;

function messageFor(result: LoginActionResult | null): string | null {
  if (!result) return null;

  switch (result.kind) {
    case "invalid-input":
      return null;
    case "invalid-credentials":
      return "Teléfono o contraseña incorrectos.";
    case "locked":
      return "Tu cuenta está bloqueada temporalmente. Inténtalo más tarde.";
    case "rate-limited":
      return result.retryAfterSeconds
        ? `Demasiados intentos. Espera ${result.retryAfterSeconds} segundos.`
        : "Demasiados intentos. Espera un momento.";
    case "unavailable":
      return "El servicio no está disponible. Inténtalo de nuevo.";
    case "authenticated":
      return null;
    case "mfa-required":
      return null;
    case "password-change-required":
      return "Debes cambiar tu contraseña temporal.";
  }
}

export function LoginForm({ notice }: { notice: string | null }) {
  const [result, formAction, isPending] = useActionState(loginAction, null);

  const fieldErrors: FieldErrors =
    result?.kind === "invalid-input" ? result.fieldErrors : {};
  const message = messageFor(result);

  return (
    <form action={formAction} className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Iniciar sesión</h1>

      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Ingresar como</legend>
        <label className="mr-4">
          <input type="radio" name="portal" value="employee" defaultChecked />{" "}
          Empleado
        </label>
        <label>
          <input type="radio" name="portal" value="admin" /> Organización
        </label>
      </fieldset>

      <div className="space-y-1">
        <label htmlFor="phone" className="text-sm font-medium">
          Teléfono
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="username"
          maxLength={32}
          required
          aria-invalid={Boolean(fieldErrors.phone)}
          aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
          className="w-full rounded-md border px-3 py-2"
        />
        {fieldErrors.phone && (
          <p id="phone-error" className="text-sm text-red-600">
            Ingresa un teléfono de 10 dígitos.
          </p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={256}
          required
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "password-error" : undefined}
          className="w-full rounded-md border px-3 py-2"
        />
        {fieldErrors.password && (
          <p id="password-error" className="text-sm text-red-600">
            Ingresa tu contraseña.
          </p>
        )}
      </div>

      {notice && <output className="block text-sm">{notice}</output>}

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
        {isPending ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
