import "client-only";

import type { IncodeSdkPort } from "../../application/ports/incode-sdk.port";
import { incodeConfig } from "./incode.config";

let setupPromise: Promise<void> | null = null;

export function initializeIncode(): Promise<void> {
  if (!setupPromise) {
    setupPromise = (async () => {
      if (!incodeConfig.apiURL) {
        throw new Error("Missing Incode API URL");
      }

      const { setup } = await import("@incodetech/core");

      await setup({
        apiURL: incodeConfig.apiURL,
      });
    })().catch((error) => {
      setupPromise = null;

      throw error;
    });
  }

  return setupPromise;
}

export async function activateIncodeSession(token: string): Promise<void> {
  if (!token.trim()) {
    throw new Error("Invalid Incode session token");
  }

  await initializeIncode();

  const { initializeSession } = await import("@incodetech/core/session");

  await initializeSession({ token });
}

export const incodeSdk: IncodeSdkPort = {
  initialize: initializeIncode,
  activateSession: activateIncodeSession,
};
