import "server-only";

import { cookies } from "next/headers";
import type { CookieJar } from "./cookie-jar";
import { baseCookieOptions } from "./onboarding-cookies";

export async function getNextCookieJar(): Promise<CookieJar> {
  const store = await cookies();

  return {
    get: (name) => store.get(name)?.value,
    set: (name, value, options) => {
      store.set(name, value, options);
    },
    delete: (name) => {
      store.set(name, "", {
        ...baseCookieOptions(),
        maxAge: 0,
      });
    },
  };
}
