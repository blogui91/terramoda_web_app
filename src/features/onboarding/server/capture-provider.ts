import "server-only";

export type CaptureProvider = "fake" | "incode";

// IDENTITY_PROVIDER=fake sustituye al SDK de Incode (solo para desarrollo, sin
// credenciales). En producción es un error de configuración: falla en voz alta
// en vez de aprobar identidades de mentiras.
export function captureProvider(): CaptureProvider {
  if (process.env.IDENTITY_PROVIDER !== "fake") return "incode";

  if (process.env.NODE_ENV === "production") {
    throw new Error("IDENTITY_PROVIDER=fake no está permitido en producción");
  }

  return "fake";
}
