export interface CaptureSession {
  readonly sdkToken: string;
  // Vencimiento del token de la sesión (ISO 8601, UTC).
  readonly expiresAt: string;
}
