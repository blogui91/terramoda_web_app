import type { IncodeSdkPort } from "../ports/incode-sdk.port";

export async function activateVerificationSession(
  sdk: IncodeSdkPort,
  token: string,
) {
  if (!token.trim()) throw new Error("Invalid session token");
  await sdk.initialize();
  await sdk.activateSession(token);
}
