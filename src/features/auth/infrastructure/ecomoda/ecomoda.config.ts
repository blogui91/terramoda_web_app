import "server-only";

import { z } from "zod";

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function isAllowedServiceUrl(value: string): boolean {
  const url = new URL(value);

  if (url.protocol === "https:") return true;

  return (
    url.protocol === "http:" &&
    LOOPBACK_HOSTS.includes(url.hostname) &&
    process.env.NODE_ENV !== "production"
  );
}

const envSchema = z.object({
  AUTH_SERVICE_URL: z
    .url()
    .refine(
      isAllowedServiceUrl,
      "AUTH_SERVICE_URL debe usar https (http solo en loopback y fuera de producción)",
    ),
  AUTH_ECOMODA_SPOKE_CODE: z
    .string()
    .regex(/^[a-z0-9-]+$/, "AUTH_ECOMODA_SPOKE_CODE tiene un formato inválido"),
});

export function getEcomodaConfig() {
  const env = envSchema.parse(process.env);

  return {
    baseUrl: env.AUTH_SERVICE_URL.replace(/\/$/, ""),
    spokeCode: env.AUTH_ECOMODA_SPOKE_CODE,
  };
}
