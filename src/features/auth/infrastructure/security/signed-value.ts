import { createHmac, timingSafeEqual } from "node:crypto";

function computeMac(purpose: string, payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(`${purpose}.${payload}`).digest();
}

export function signValue(
  value: string,
  purpose: string,
  secret: string,
): string {
  const payload = Buffer.from(value, "utf-8").toString("base64url");
  const signature = computeMac(purpose, payload, secret).toString("base64url");

  return `${payload}.${signature}`;
}

export function verifySignedValue(
  signed: string,
  purpose: string,
  secret: string,
): string | null {
  const parts = signed.split(".");

  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = computeMac(purpose, payload, secret);
  const received = Buffer.from(signature, "base64url");

  if (received.length !== expected.length) {
    return null;
  }

  if (!timingSafeEqual(received, expected)) return null;

  return Buffer.from(payload, "base64url").toString("utf-8");
}
