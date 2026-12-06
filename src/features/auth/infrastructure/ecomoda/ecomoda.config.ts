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

const serviceUrl = (name: string) =>
  z
    .url()
    .refine(
      isAllowedServiceUrl,
      `${name} debe usar https (http solo en loopback y fuera de producción`,
    );

const envSchema = z.object({
  AUTH_SERVICE_URL: serviceUrl("AUTH_SERVICE_URL"),
  AUTH_ECOMODA_SPOKE_CODE: z
    .string()
    .regex(/^[a-z0-9-]+$/, "AUTH_ECOMODA_SPOKE_CODE tiene un formato inválido"),
  AUTH_ECOMODA_ISSUER: serviceUrl("AUTH_ECOMODA_ISSUER"),
  AUTH_ECOMODA_AUDIENCE: z.string().min(1),
});

export function getEcomodaConfig() {
  const env = envSchema.parse(process.env);
  const issuer = env.AUTH_ECOMODA_ISSUER.replace(/\/$/, "");
  const baseUrl = env.AUTH_SERVICE_URL.replace(/\/$/, "");

  return {
    baseUrl,
    spokeCode: env.AUTH_ECOMODA_SPOKE_CODE,
    issuers: [issuer, `${issuer}/spokes/${env.AUTH_ECOMODA_SPOKE_CODE}`],
    audience: env.AUTH_ECOMODA_AUDIENCE,
    jwksUrl: `${baseUrl}/.well-known/jwks.json`,
  };
}
