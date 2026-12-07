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
  TERRAMODA_CORE_URL: z
    .url()
    .refine(
      isAllowedServiceUrl,
      "TERRAMODA_CORE_URL debe usar https (http solo en loopback y fuera de producción)",
    ),
});

export function getTerramodaCoreConfig() {
  const env = envSchema.parse(process.env);

  return { baseUrl: env.TERRAMODA_CORE_URL.replace(/\/$/, "") };
}
