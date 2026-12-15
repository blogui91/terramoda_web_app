import "server-only";

import { z } from "zod";

const providerSchema = z.enum(["fake", "incode"]).default("incode");

export type CaptureProvider = z.infer<typeof providerSchema>;

// El adaptador falso nunca puede estar activo en producción: si alguien lo
// configura por error, la app falla en voz alta en vez de aprobar identidades.
export function getCaptureProvider(): CaptureProvider {
  const provider = providerSchema.parse(
    process.env.IDENTITY_PROVIDER || undefined,
  );

  if (provider === "fake" && process.env.NODE_ENV === "production") {
    throw new Error("IDENTITY_PROVIDER=fake no está permitido en producción");
  }

  return provider;
}

// Para las rutas BFF del simulador: nunca lanza, solo responde "no está habilitado".
export function isFakeCaptureEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.IDENTITY_PROVIDER === "fake"
  );
}

// Solo desarrollo: si INCODE_SESSION_TOKEN está definido (sesión creada a mano),
// la captura usa ese token en lugar del que devuelve Core. Core sigue creando la
// entrevista, así que el interview_id y el `finish` no cambian. Nunca en producción.
export function getSessionTokenOverride(): string | undefined {
  if (process.env.NODE_ENV === "production") return undefined;

  return process.env.INCODE_SESSION_TOKEN?.trim() || undefined;
}
