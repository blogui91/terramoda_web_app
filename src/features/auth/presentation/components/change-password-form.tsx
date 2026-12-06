"use client";

import { useActionState } from "react";
import {
  type ChangePasswordActionResult,
  changePasswordAction,
} from "../actions/change-password.action";

type FieldName = "currentPassword" | "newPassword" | "confirmPassword";
type FieldErrors = Partial<Record<FieldName, string[]>>;

function messageFor(result: ChangePasswordActionResult | null): string | null {
  if (!result) return null;

  switch (result.kind) {
    case "wrong-current-password":
      return "La contraseña actual es incorrecta.";
    case "password-rejected":
      return "La nueva contraseña no cumple los requisitos o es igual a la actual.";
    case "rate-limited":
      return result.retryAfterSeconds
        ? `Demasiados intentos. Espera ${result.retryAfterSeconds} segundos.`
        : "Demasiados intentos. Espera un momento.";
    case "unavailable":
      return "El servicio no está disponible. Inténtalo de nuevo.";
    case "invalid-input":
    case "changed":
    case "no-session":
      return null;
  }
}

function FieldErrorList({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.length) return null;

  return (
    <ul id={id} className="text-sm text-red-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

export function ChangePasswordForm() {
  const [result, formAction, isPending] = useActionState(
    changePasswordAction,
    null,
  );

  const fieldErrors: FieldErrors =
    result?.kind === "invalid-input" ? result.fieldErrors : {};
  const message = messageFor(result);

  return (
    <form action={formAction} className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Cambia tu contraseña</h1>
      <p className="text-sm text-zinc-600">
        Tu contraseña es temporal. Elige una nueva para continuar: mínimo 12
        caracteres, con mayúscula, minúscula, número y símbolo.
      </p>

      <div className="space-y-1">
        <label htmlFor="currentPassword" className="text-sm font-medium">
          Contraseña actual
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={256}
          required
          aria-invalid={Boolean(fieldErrors.currentPassword)}
          aria-describedby={
            fieldErrors.currentPassword ? "currentPassword-error" : undefined
          }
          className="w-full rounded-md border px-3 py-2"
        />
        <FieldErrorList
          id="currentPassword-error"
          errors={fieldErrors.currentPassword}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="newPassword" className="text-sm font-medium">
          Nueva contraseña
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          maxLength={256}
          required
          aria-invalid={Boolean(fieldErrors.newPassword)}
          aria-describedby={
            fieldErrors.newPassword ? "newPassword-error" : undefined
          }
          className="w-full rounded-md border px-3 py-2"
        />
        <FieldErrorList
          id="newPassword-error"
          errors={fieldErrors.newPassword}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Confirma la nueva contraseña
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          maxLength={256}
          required
          aria-invalid={Boolean(fieldErrors.confirmPassword)}
          aria-describedby={
            fieldErrors.confirmPassword ? "confirmPassword-error" : undefined
          }
          className="w-full rounded-md border px-3 py-2"
        />
        <FieldErrorList
          id="confirmPassword-error"
          errors={fieldErrors.confirmPassword}
        />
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
        {isPending ? "Guardando..." : "Cambiar contraseña"}
      </button>
    </form>
  );
}
