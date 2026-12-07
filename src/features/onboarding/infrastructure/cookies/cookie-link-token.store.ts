import type { LinkTokenStore } from "../../application/ports/link-token-store";
import { isPlausibleLinkToken } from "../../domain/link-token";
import type { CookieJar } from "./cookie-jar";
import {
  baseCookieOptions,
  LINK_COOKIE_MAX_AGE_SECONDS,
  ONBOARDING_COOKIE,
} from "./onboarding-cookies";

export class CookieLinkTokenStore implements LinkTokenStore {
  constructor(private readonly getJar: () => Promise<CookieJar>) {}

  async save(linkToken: string): Promise<void> {
    const jar = await this.getJar();

    jar.set(ONBOARDING_COOKIE.link, linkToken, {
      ...baseCookieOptions(),
      maxAge: LINK_COOKIE_MAX_AGE_SECONDS,
    });
  }

  async read(): Promise<string | null> {
    const jar = await this.getJar();
    const value = jar.get(ONBOARDING_COOKIE.link);

    return value !== undefined && isPlausibleLinkToken(value) ? value : null;
  }

  async clear(): Promise<void> {
    const jar = await this.getJar();

    jar.delete(ONBOARDING_COOKIE.link);
  }
}
