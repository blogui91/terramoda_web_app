export interface VerificationSession {
  token: string;
  // Vencimiento del token (ISO 8601, UTC), si la ruta BFF lo entrega.
  expiresAt?: string;
}
