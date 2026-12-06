import { z } from "zod";
import type { SessionActivity } from "../../domain/session-activity";
import { signValue, verifySignedValue } from "../security/signed-value";

const PURPOSE = "session-activity";

const payloadSchema = z.object({
  s: z.number().int().positive(),
  a: z.number().int().positive(),
});

export function encodeActivity(
  activity: SessionActivity,
  secret: string,
): string {
  const payload = JSON.stringify({
    s: activity.startedAt.getTime(),
    a: activity.lastActivityAt.getTime(),
  });

  return signValue(payload, PURPOSE, secret);
}

export function decodeActivity(
  signed: string,
  secret: string,
): SessionActivity | null {
  const value = verifySignedValue(signed, PURPOSE, secret);
  if (value === null) return null;

  let json: unknown;
  try {
    json = JSON.parse(value);
  } catch {
    return null;
  }

  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return null;

  return {
    startedAt: new Date(parsed.data.s),
    lastActivityAt: new Date(parsed.data.a),
  };
}
