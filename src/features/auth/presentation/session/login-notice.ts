import type { SessionEndReason } from "../../application/dto/session-resolution";

type LoginNotice =
  | SessionEndReason
  | "password-changed"
  | "password-change-expired"
  | "onboarding-completed";

const MESSAGES: Record<LoginNotice, string> = {
  idle: "Tu sesión se cerró por inactividad. Inicia sesión de nuevo.",
  absolute: "Tu sesión alcanzó su duración máxima. Inicia sesión de nuevo.",
  invalid: "Por seguridad, tu sesión se cerró. Inicia sesión de nuevo.",
  rejected: "Tu sesión ya no es válida. Inicia sesión de nuevo.",
  "password-changed":
    "Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.",
  "password-change-expired":
    "El cambio de contraseña venció. Inicia sesión de nuevo para continuar.",
  "onboarding-completed":
    "Tu cuenta fue creada. Inicia sesión con tu teléfono y tu contraseña.",
};

export function loginNoticeMessage(
  value: string | string[] | undefined,
): string | null {
  if (typeof value !== "string" || !Object.hasOwn(MESSAGES, value)) {
    return null;
  }

  return MESSAGES[value as LoginNotice];
}
