import "server-only";

import { cookies } from "next/headers";
import { baseCookieOptions } from "./auth-cookies";
import type { CookieJar } from "./cookie-jar";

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
