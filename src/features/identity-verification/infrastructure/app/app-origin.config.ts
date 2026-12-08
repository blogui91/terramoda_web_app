import "server-only";

import { z } from "zod";
import { isAllowedServiceUrl } from "../config/allowed-service-url";

const envSchema = z.object({
  ONBOARDING_APP_URL: z
    .url()
    .refine(
      isAllowedServiceUrl,
      "ONBOARDING_APP_URL debe usar https (http solo en loopback y fuera de producción)",
    ),
});

// Origen público de esta app (el de la liga que llega por correo). Sale de
// configuración y nunca de los encabezados de la petición, que el cliente controla.
export function getAppOrigin(): string {
  const env = envSchema.parse(process.env);

  return new URL(env.ONBOARDING_APP_URL).origin;
}
