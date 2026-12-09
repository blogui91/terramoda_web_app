// Resultado de registrar en Core que el empleado aceptó el aviso de privacidad.
// "conflict": la liga ya pasó ese paso (p. ej. se aceptó desde otro dispositivo); no
// es un error: /onboarding decide a dónde sigue.
export type AcceptConsentResult =
  | { readonly kind: "accepted" }
  | { readonly kind: "conflict" }
  | { readonly kind: "not-found" }
  | { readonly kind: "expired" };
