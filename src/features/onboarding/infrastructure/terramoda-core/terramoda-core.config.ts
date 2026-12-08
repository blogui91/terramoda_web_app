import "server-only";

import { z } from "zod";
import { isAllowedServiceUrl } from "../config/allowed-service-url";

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
