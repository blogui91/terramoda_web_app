import "server-only";

import { randomUUID } from "node:crypto";
import type { DeviceStore } from "../../application/ports/device-store";
import { AUTH_COOKIE, baseCookieOptions } from "./auth-cookies";
import type { CookieJar } from "./cookie-jar";

const DEVICE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class CookieDeviceStore implements DeviceStore {
  constructor(private readonly getJar: () => Promise<CookieJar>) {}

  async getOrCreateDeviceId(): Promise<string> {
    const jar = await this.getJar();
    const existing = jar.get(AUTH_COOKIE.device);

    if (existing && UUID_PATTERN.test(existing)) return existing;

    const deviceId = randomUUID();

    jar.set(AUTH_COOKIE.device, deviceId, {
      ...baseCookieOptions(),
      maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
    });

    return deviceId;
  }
}
